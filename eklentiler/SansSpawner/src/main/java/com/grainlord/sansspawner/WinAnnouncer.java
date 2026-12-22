package com.grainlord.sansspawner;

import net.kyori.adventure.audience.Audience;
import net.kyori.adventure.bossbar.BossBar;
import net.kyori.adventure.text.Component;
import net.kyori.adventure.text.minimessage.tag.resolver.Placeholder;
import net.kyori.adventure.text.minimessage.tag.resolver.TagResolver;
import net.kyori.adventure.title.Title;
import org.bukkit.Bukkit;
import org.bukkit.entity.Player;
import org.bukkit.event.EventHandler;
import org.bukkit.event.Listener;
import org.bukkit.event.player.PlayerChangedWorldEvent;
import org.bukkit.event.player.PlayerJoinEvent;
import org.bukkit.event.player.PlayerQuitEvent;
import org.bukkit.scheduler.BukkitTask;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Deque;
import java.util.HashMap;
import java.util.List;
import java.util.UUID;

/**
 * Sunucu geneli duyurular: sohbet mesajı, bildirim sesi, süreli ve animasyonlu BossBar, oyuncuya başlık.
 * <ul>
 *   <li>{@link Kind#WIN}: şansla kazanım (spawners.yml {@code broadcast-on-win} true ise);</li>
 *   <li>{@link Kind#RARE}: şans {@code rare.max-chance} ve altındayken kazanım; renkleri nabız gibi
 *       değişen çubuk. Nadir kazanım, türün {@code broadcast-on-win} değerine bakılmadan duyurulur;</li>
 *   <li>{@link Kind#FAIL}: bedeli {@code fail.min-cost} ve üstündeki denemenin kaybedilmesi.</li>
 * </ul>
 * Her oyuncu en fazla {@code max-concurrent} çubuk görür. Önizleme yalnızca kendi ekranında yer açar.
 * WORLD çubukları işlemin yapıldığı dünyaya aittir. {@link #clearAll()} reload ve
 * kapanışta bütün çubukları gizler, görevleri iptal eder.
 */
public final class WinAnnouncer implements Listener {

    /** Duyuru türü. */
    public enum Kind { WIN, RARE, FAIL }

    /** Animasyon adımı (tick). */
    private static final long STEP_TICKS = 2L;
    /** Nadir çubuğun renk değiştirme aralığı (tick). */
    private static final long PULSE_TICKS = 10L;

    private final SansSpawnerPlugin plugin;
    private final Deque<ActiveBar> active = new ArrayDeque<>();

    private static final class ActiveBar {
        final BossBar bar;
        final List<Player> viewers;
        final Settings.BossBarScope scope;
        // Dünya nesnesini açık tutmadan duyurunun kaynağını sakla.
        final UUID worldId;
        final boolean preview;
        BukkitTask task;

        ActiveBar(BossBar bar, List<Player> viewers, Settings.BossBarScope scope, UUID worldId, boolean preview) {
            this.bar = bar;
            this.viewers = viewers;
            this.scope = scope;
            this.worldId = worldId;
            this.preview = preview;
        }

        void dispose() {
            if (task != null) {
                task.cancel();
                task = null;
            }
            for (Player p : viewers) {
                p.hideBossBar(bar);
            }
            viewers.clear();
        }
    }

    public WinAnnouncer(SansSpawnerPlugin plugin) {
        this.plugin = plugin;
    }

    private Settings s() {
        return plugin.settings();
    }

    private Messages m() {
        return plugin.messages();
    }

    // ───────────────────────────── Olaylar ─────────────────────────────

    /** Başarılı denemeden sonra çağrılır. */
    public void announceWin(Player winner, Quote q) {
        Settings s = s();
        if (q.bypass() && !s.announceBypass) {
            // Yetkili alımı şans değildir; yöneticiye neden duyuru olmadığını söyle.
            m().send(winner, "announce.bypass-note");
            return;
        }
        Kind kind = s.rareEnabled && !q.bypass() && q.chance() <= s.rareMaxChance ? Kind.RARE : Kind.WIN;
        if (kind == Kind.WIN && !q.entry().broadcastOnWin()) {
            title(winner, kind, q, true);
            return;
        }
        show(winner, kind, q, false);
    }

    /** Başarısız denemeden sonra çağrılır. */
    public void announceFail(Player loser, Quote q, boolean destroyed) {
        Settings s = s();
        if (s.failEnabled && q.cost() >= s.failMinCost) {
            show(loser, Kind.FAIL, q, false, destroyed);
        } else {
            title(loser, Kind.FAIL, q, destroyed);
        }
    }

    /**
     * Yönetici önizlemesi: duyuruyu yalnızca {@code viewer} görür (sohbet, ses, çubuk, başlık),
     * sunucuya hiçbir şey gitmez.
     */
    public void preview(Player viewer, Kind kind, Quote q) {
        m().send(viewer, "announce.preview-note");
        show(viewer, kind, q, true, s().failMode == FailMode.DESTROY);
    }

    private void show(Player subject, Kind kind, Quote q, boolean preview) {
        show(subject, kind, q, preview, true);
    }

    private void show(Player subject, Kind kind, Quote q, boolean preview, boolean destroyed) {
        Settings s = s();
        TagResolver r = resolvers(subject, q, destroyed);
        Collection<? extends Player> everyone = preview ? List.of(subject) : Bukkit.getOnlinePlayers();
        String key = switch (kind) {
            case WIN -> "announce.";
            case RARE -> "announce.rare-";
            case FAIL -> "announce.fail-";
        };
        boolean chat = kind == Kind.FAIL ? s.failChat : s.broadcastEnabled;
        boolean bar = kind == Kind.FAIL ? s.failBossBar : s.bossBarEnabled;
        if (chat) {
            Component msg = m().prefixed(key + "chat", r);
            if (preview) {
                ((Audience) subject).sendMessage(msg);
            } else {
                Bukkit.getServer().sendMessage(msg);
            }
            playAll(kind == Kind.FAIL ? s.failSound : s.broadcastSound, everyone);
            if (kind == Kind.RARE) {
                playAll(s.rareSound, everyone);
            }
        }
        if (bar) {
            BossBar.Color color = switch (kind) {
                case WIN -> s.bossBarColor;
                case RARE -> s.rareColor;
                case FAIL -> s.failColor;
            };
            showBar(subject, m().get(key + "bossbar", r), color, kind == Kind.RARE && s.rarePulse,
                    preview ? Settings.BossBarScope.PLAYER : s.bossBarScope, preview);
        }
        title(subject, kind, q, destroyed);
    }

    // ───────────────────────────── Parçalar ─────────────────────────────

    private TagResolver resolvers(Player p, Quote q, boolean destroyed) {
        Settings s = s();
        return TagResolver.resolver(
                Placeholder.unparsed("player", p.getName()),
                Placeholder.parsed("mob", q.entry().displayName()),
                Placeholder.unparsed("chance", Format.percent(q.chance())),
                Placeholder.unparsed("cost", Format.money(q.cost(), s)),
                Placeholder.unparsed("time", Format.duration(s.cooldownSeconds)),
                Placeholder.component("result", m().get(destroyed ? "announce.result-destroy" : "announce.result-cooldown",
                        Placeholder.unparsed("time", Format.duration(s.cooldownSeconds)))));
    }

    /** Oyuncunun ekranının ortasında başlık ve alt başlık. */
    private void title(Player p, Kind kind, Quote q, boolean destroyed) {
        Settings s = s();
        if (!s.titleEnabled || (kind == Kind.FAIL && !s.titleOnFail)) {
            return;
        }
        String key = switch (kind) {
            case WIN -> "announce.title";
            case RARE -> "announce.rare-title";
            case FAIL -> "announce.fail-title";
        };
        TagResolver r = resolvers(p, q, destroyed);
        ((Audience) p).showTitle(Title.title(m().get(key, r), m().get(key + "-sub", r),
                Title.Times.times(s.titleFadeIn, s.titleStay, s.titleFadeOut)));
    }

    private static void playAll(SoundSpec sound, Collection<? extends Player> to) {
        if (!sound.enabled()) {
            return;
        }
        for (Player p : to) {
            sound.play(p);
        }
    }

    private void showBar(Player subject, Component title, BossBar.Color color, boolean pulse,
                         Settings.BossBarScope scope, boolean preview) {
        Settings s = s();
        List<Player> viewers = new ArrayList<>(switch (scope) {
            case GLOBAL -> Bukkit.getOnlinePlayers();
            case WORLD -> subject.getWorld().getPlayers();
            case PLAYER -> List.of(subject);
        });
        if (viewers.isEmpty()) {
            return;
        }
        BossBar bar = BossBar.bossBar(title, 1.0f, color, s.bossBarOverlay);
        UUID worldId = scope == Settings.BossBarScope.WORLD ? subject.getWorld().getUID() : null;
        ActiveBar ab = new ActiveBar(bar, viewers, scope, worldId, preview);
        active.addLast(ab);
        trimBars(s.bossBarMaxConcurrent);
        for (Audience a : viewers) {
            a.showBossBar(bar);
        }

        long totalTicks = s.bossBarSeconds * 20L;
        BossBar.Color alt = color == BossBar.Color.PINK ? BossBar.Color.PURPLE : BossBar.Color.PINK;
        boolean animate = s.bossBarAnimate;
        if (animate || pulse) {
            ab.task = Bukkit.getScheduler().runTaskTimer(plugin, new Runnable() {
                private long elapsed;

                @Override
                public void run() {
                    elapsed += STEP_TICKS;
                    if (elapsed >= totalTicks) {
                        remove(ab);
                        return;
                    }
                    if (animate) {
                        bar.progress(Math.max(0f, Math.min(1f, 1f - (float) elapsed / totalTicks)));
                    }
                    if (pulse && elapsed % PULSE_TICKS == 0) {
                        bar.color((elapsed / PULSE_TICKS) % 2 == 1 ? alt : color);
                    }
                }
            }, STEP_TICKS, STEP_TICKS);
        } else {
            ab.task = Bukkit.getScheduler().runTaskLater(plugin, () -> remove(ab), totalTicks);
        }
    }

    /** Önizlemeler genel duyuru kotasını tüketmez. Her ekranda en yeni çubuklar kalır. */
    private void trimBars(int limit) {
        if (active.size() <= limit) {
            return;
        }
        if (active.stream().noneMatch(ab -> ab.preview || ab.worldId != null)) {
            active.removeFirst().dispose();
            return;
        }
        var visible = new HashMap<Player, Integer>();
        // Her dünya kendi sınırını kullanır. Diğer kapsamlar eski ortak sırayı korur.
        var announcements = new HashMap<UUID, Integer>();
        for (var it = active.descendingIterator(); it.hasNext();) {
            ActiveBar ab = it.next();
            if (!ab.preview && announcements.merge(ab.worldId, 1, Integer::sum) > limit) {
                it.remove();
                ab.dispose();
                continue;
            }
            ab.viewers.removeIf(player -> {
                if (visible.merge(player, 1, Integer::sum) <= limit) {
                    return false;
                }
                player.hideBossBar(ab.bar);
                return true;
            });
            // GLOBAL ve WORLD duyurularını sonradan gelenler de görebilir.
            if (ab.scope == Settings.BossBarScope.PLAYER && ab.viewers.isEmpty()) {
                it.remove();
                ab.dispose();
            }
        }
    }

    private void remove(ActiveBar ab) {
        active.remove(ab);
        ab.dispose();
    }

    @EventHandler
    public void onJoin(PlayerJoinEvent e) {
        Player player = e.getPlayer();
        UUID worldId = player.getWorld().getUID();
        for (ActiveBar ab : active) {
            if (ab.scope == Settings.BossBarScope.GLOBAL || worldId.equals(ab.worldId)) {
                player.showBossBar(ab.bar);
                ab.viewers.add(player);
            }
        }
    }

    @EventHandler
    public void onWorldChange(PlayerChangedWorldEvent e) {
        Player player = e.getPlayer();
        UUID worldId = player.getWorld().getUID();
        List<ActiveBar> entering = new ArrayList<>();
        for (ActiveBar ab : active) {
            if (ab.worldId == null) {
                continue;
            }
            if (worldId.equals(ab.worldId)) {
                if (!ab.viewers.contains(player)) {
                    ab.viewers.add(player);
                    entering.add(ab);
                }
            } else if (ab.viewers.remove(player)) {
                player.hideBossBar(ab.bar);
            }
        }
        if (!entering.isEmpty()) {
            // Oyuncunun özel önizlemelerini de ekran sınırına dahil et.
            trimBars(s().bossBarMaxConcurrent);
            for (ActiveBar ab : entering) {
                if (ab.viewers.contains(player)) {
                    player.showBossBar(ab.bar);
                }
            }
        }
    }

    @EventHandler
    public void onQuit(PlayerQuitEvent e) {
        for (var it = active.iterator(); it.hasNext();) {
            ActiveBar ab = it.next();
            if (ab.viewers.remove(e.getPlayer()) && ab.preview) {
                it.remove();
                ab.dispose();
            }
        }
    }

    /** Görünen bütün çubukları kaldırır (reload, kapanış). */
    public void clearAll() {
        while (!active.isEmpty()) {
            active.pollFirst().dispose();
        }
    }

    /** Test ve istatistik için: şu an gösterilen çubuk sayısı. */
    public int activeCount() {
        return active.size();
    }
}
