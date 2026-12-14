package com.grainlord.sansspawner;

import net.kyori.adventure.audience.Audience;
import net.kyori.adventure.bossbar.BossBar;
import net.kyori.adventure.text.Component;
import net.kyori.adventure.text.minimessage.tag.resolver.Placeholder;
import net.kyori.adventure.text.minimessage.tag.resolver.TagResolver;
import org.bukkit.Bukkit;
import org.bukkit.entity.Player;
import org.bukkit.scheduler.BukkitTask;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.List;

/**
 * Kazanım duyurusu: sunucu geneli sohbet mesajı + bildirim sesi ve süreli, animasyonlu BossBar.
 * Aynı anda en fazla {@code max-concurrent} çubuk gösterilir; fazlası gelirse en eskisi kaldırılır.
 * {@link #clearAll()} reload ve kapanışta bütün çubukları gizler, görevleri iptal eder.
 */
public final class WinAnnouncer {

    /** Animasyon adımı (tick). */
    private static final long STEP_TICKS = 2L;

    private final SansSpawnerPlugin plugin;
    private final Deque<ActiveBar> active = new ArrayDeque<>();

    private static final class ActiveBar {
        final BossBar bar;
        final List<Player> viewers;
        BukkitTask task;

        ActiveBar(BossBar bar, List<Player> viewers) {
            this.bar = bar;
            this.viewers = viewers;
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

    /** Başarılı (yetkisiz, gerçek şanslı) denemeden sonra çağrılır. */
    public void announce(Player winner, Quote q) {
        Settings s = plugin.settings();
        if (!q.entry().broadcastOnWin()) {
            return;
        }
        TagResolver r = TagResolver.resolver(
                Placeholder.unparsed("player", winner.getName()),
                Placeholder.parsed("mob", q.entry().displayName()),
                Placeholder.unparsed("chance", Format.percent(q.chance())),
                Placeholder.unparsed("cost", Format.money(q.cost(), s)));
        if (s.broadcastEnabled) {
            Bukkit.getServer().sendMessage(plugin.messages().prefixed("announce.chat", r));
            if (s.broadcastSound.enabled()) {
                for (Player p : Bukkit.getOnlinePlayers()) {
                    s.broadcastSound.play(p);
                }
            }
        }
        if (s.bossBarEnabled) {
            showBar(winner, plugin.messages().get("announce.bossbar", r), s);
        }
    }

    private void showBar(Player winner, Component title, Settings s) {
        List<Player> viewers = new ArrayList<>(switch (s.bossBarScope) {
            case GLOBAL -> Bukkit.getOnlinePlayers();
            case WORLD -> winner.getWorld().getPlayers();
            case PLAYER -> List.of(winner);
        });
        if (viewers.isEmpty()) {
            return;
        }
        while (active.size() >= s.bossBarMaxConcurrent) {
            active.pollFirst().dispose();
        }
        BossBar bar = BossBar.bossBar(title, 1.0f, s.bossBarColor, s.bossBarOverlay);
        ActiveBar ab = new ActiveBar(bar, viewers);
        for (Audience a : viewers) {
            a.showBossBar(bar);
        }
        active.addLast(ab);

        long totalTicks = s.bossBarSeconds * 20L;
        if (s.bossBarAnimate) {
            ab.task = Bukkit.getScheduler().runTaskTimer(plugin, new Runnable() {
                private long elapsed;

                @Override
                public void run() {
                    elapsed += STEP_TICKS;
                    if (elapsed >= totalTicks) {
                        remove(ab);
                        return;
                    }
                    bar.progress(Math.max(0f, Math.min(1f, 1f - (float) elapsed / totalTicks)));
                }
            }, STEP_TICKS, STEP_TICKS);
        } else {
            ab.task = Bukkit.getScheduler().runTaskLater(plugin, () -> remove(ab), totalTicks);
        }
    }

    private void remove(ActiveBar ab) {
        active.remove(ab);
        ab.dispose();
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
