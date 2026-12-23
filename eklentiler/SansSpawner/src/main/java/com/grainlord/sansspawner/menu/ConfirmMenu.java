package com.grainlord.sansspawner.menu;

import com.grainlord.sansspawner.BlockKey;
import com.grainlord.sansspawner.FailMode;
import com.grainlord.sansspawner.Format;
import com.grainlord.sansspawner.Messages;
import com.grainlord.sansspawner.Quote;
import com.grainlord.sansspawner.SansSpawnerPlugin;
import com.grainlord.sansspawner.Settings;
import net.kyori.adventure.text.Component;
import net.kyori.adventure.text.format.TextDecoration;
import net.kyori.adventure.text.minimessage.tag.resolver.Placeholder;
import net.kyori.adventure.text.minimessage.tag.resolver.TagResolver;
import org.bukkit.Bukkit;
import org.bukkit.Material;
import org.bukkit.entity.Player;
import org.bukkit.inventory.Inventory;
import org.bukkit.inventory.InventoryHolder;
import org.bukkit.inventory.ItemFlag;
import org.bukkit.inventory.ItemStack;
import org.bukkit.scheduler.BukkitTask;

import java.util.ArrayList;
import java.util.List;

/**
 * 45 yuvalık onay menüsü (sunucu menü düzeni: bilgi üst ortada, kapat alt ortada).
 * <pre>
 *  ▒ ▒ ▒ ▒ ❖ ▒ ▒ ▒ ▒      4  = spawner bilgisi
 *  ▒ ⛃ ✧ ✎ ★ ♛ ✘ ⛃ ▒      10 bedel · 11 temel şans · 12 İpeksi Dokunuş · 13 toplam şans
 *  ▒ ■ ■ ■ ■ ■ ■ ■ ▒          14 rütbe · 15 başarısızlık · 16 bakiye
 *  ▒ · · · ✔ · · · ▒      19-25 şans göstergesi (yeşil kazanma, kırmızı kaybetme payı)
 *  ▒ ▒ ▒ ▒ ✘ ▒ ▒ ▒ ▒      31 = şansını dene · 40 = vazgeç
 * </pre>
 * Gösterge açılışta soldan sağa dolar (2 tick'te bir yuva).
 */
public final class ConfirmMenu implements InventoryHolder {

    public static final int SIZE = 45;
    public static final int SLOT_INFO = 4;
    public static final int SLOT_COST = 10;
    public static final int SLOT_BASE = 11;
    public static final int SLOT_SILK = 12;
    public static final int SLOT_TOTAL = 13;
    public static final int SLOT_RANK = 14;
    public static final int SLOT_RISK = 15;
    public static final int SLOT_BALANCE = 16;
    public static final int METER_FIRST = 19;
    public static final int METER_SIZE = 7;
    public static final int SLOT_CONFIRM = 31;
    public static final int SLOT_CANCEL = 40;

    private static final int[] FRAME = {1, 2, 6, 7, 9, 17, 18, 26, 27, 35, 37, 38, 42, 43};
    /** Sarı vurgu: dört köşe, bilgi ve vazgeç öğelerinin iki yanı. */
    private static final int[] ACCENT = {0, 8, 36, 44, 3, 5, 39, 41};
    private static final int[] FLOOR = {28, 29, 30, 32, 33, 34};

    private final BlockKey key;
    private final Quote quote;
    private final Inventory inventory;
    private boolean used;
    private BukkitTask animation;

    private ConfirmMenu(BlockKey key, Quote quote, Component title) {
        this.key = key;
        this.quote = quote;
        this.inventory = Bukkit.createInventory(this, SIZE, title);
    }

    public static void open(SansSpawnerPlugin plugin, Player p, BlockKey key, Quote q) {
        Messages m = plugin.messages();
        Settings s = plugin.settings();
        var current = plugin.service().displayBalance(p);
        if (current.isEmpty()) {
            m.send(p, "balance-unavailable");
            return;
        }
        double balance = current.getAsDouble();
        boolean affordable = q.bypass() || q.cost() <= 0 || balance + 1e-9 >= q.cost();
        boolean destroy = q.failMode() == FailMode.DESTROY;
        TagResolver r = plugin.service().resolvers(q, current,
                Placeholder.unparsed("time", Format.duration(q.cooldownSeconds())),
                Placeholder.unparsed("missing", Format.money(Math.max(0, q.cost() - balance), s)),
                Placeholder.unparsed("after", Format.money(Math.max(0, balance - q.cost()), s)),
                Placeholder.unparsed("lose", Format.percent(100.0 - q.chance())));

        ConfirmMenu menu = new ConfirmMenu(key, q, m.get("menu.title", r));
        Inventory inv = menu.inventory;

        ItemStack frame = pane(Material.BLACK_STAINED_GLASS_PANE);
        ItemStack accent = pane(Material.YELLOW_STAINED_GLASS_PANE);
        ItemStack floor = pane(Material.GRAY_STAINED_GLASS_PANE);
        for (int i : FRAME) {
            inv.setItem(i, frame);
        }
        for (int i : ACCENT) {
            inv.setItem(i, accent);
        }
        for (int i : FLOOR) {
            inv.setItem(i, floor);
        }
        for (int i = 0; i < METER_SIZE; i++) {
            inv.setItem(METER_FIRST + i, floor);
        }

        inv.setItem(SLOT_INFO, item(Material.SPAWNER, false, m, "menu.info", r));
        inv.setItem(SLOT_COST, item(Material.GOLD_INGOT, false, m, "menu.cost", r));
        inv.setItem(SLOT_BASE, item(Material.EXPERIENCE_BOTTLE, false, m, "menu.base", r));
        boolean silkOn = q.silk() > 0;
        inv.setItem(SLOT_SILK, item(silkOn ? Material.ENCHANTED_BOOK : Material.BOOK, silkOn, m, "menu.silk", r));
        inv.setItem(SLOT_TOTAL, item(Material.NETHER_STAR, true, m, "menu.total", r));
        inv.setItem(SLOT_RANK, item(Material.NAME_TAG, q.rank() > 0, m, "menu.rank", r));
        inv.setItem(SLOT_RISK, item(destroy ? Material.TNT : Material.CLOCK, false, m,
                destroy ? "menu.risk-destroy" : "menu.risk-cooldown", r));
        inv.setItem(SLOT_BALANCE, item(affordable ? Material.SUNFLOWER : Material.DEAD_BUSH, false, m,
                affordable ? "menu.balance-ok" : "menu.balance-low", r));
        inv.setItem(SLOT_CONFIRM, item(affordable ? Material.LIME_CONCRETE : Material.GRAY_CONCRETE, affordable, m,
                affordable ? "menu.confirm" : "menu.confirm-locked", r));
        inv.setItem(SLOT_CANCEL, item(Material.BARRIER, false, m, "menu.cancel", r));

        if (p.openInventory(inv) == null || p.getOpenInventory().getTopInventory().getHolder(false) != menu) {
            return;
        }
        plugin.service().registerMenu(p.getUniqueId(), menu);

        // Şans göstergesi: kazanma payı kadar yeşil, kalanı kırmızı; soldan sağa dolar.
        int green = (int) Math.round(q.chance() / 100.0 * METER_SIZE);
        if (q.chance() > 0 && green == 0) {
            green = 1;
        }
        if (q.chance() < 100 && green == METER_SIZE) {
            green = METER_SIZE - 1;
        }
        ItemStack win = item(Material.LIME_STAINED_GLASS_PANE, false, m, "menu.meter-win", r);
        ItemStack lose = item(Material.RED_STAINED_GLASS_PANE, false, m, "menu.meter-lose", r);
        final int g = green;
        menu.animation = Bukkit.getScheduler().runTaskTimer(plugin, new Runnable() {
            private int i;

            @Override
            public void run() {
                if (inv.getViewers().isEmpty()) {
                    menu.stopAnimation();
                    return;
                }
                inv.setItem(METER_FIRST + i, i < g ? win : lose);
                i++;
                if (i == METER_SIZE) {
                    menu.stopAnimation();
                }
            }
        }, 2L, 2L);
    }

    void stopAnimation() {
        if (animation != null) {
            animation.cancel();
            animation = null;
        }
    }

    /** Ad ve açıklama messages.yml'deki {@code <key>-name} ve {@code <key>-lore} anahtarlarından gelir. */
    private static ItemStack item(Material mat, boolean glint, Messages m, String key, TagResolver r) {
        ItemStack it = ItemStack.of(mat);
        LoreFrame.Result framed = LoreFrame.build(m.menuText(m.raw(key + "-name"), r),
                m.rawList(key + "-lore"), raw -> m.menuText(raw, r));
        it.editMeta(meta -> {
            meta.displayName(plain(framed.name()));
            List<Component> lore = new ArrayList<>();
            for (Component c : framed.lore()) {
                lore.add(plain(c));
            }
            meta.lore(lore);
            meta.addItemFlags(ItemFlag.values());
            if (glint) {
                meta.setEnchantmentGlintOverride(true);
            }
        });
        return it;
    }

    private static ItemStack pane(Material mat) {
        ItemStack it = ItemStack.of(mat);
        it.editMeta(meta -> meta.setHideTooltip(true));
        return it;
    }

    private static Component plain(Component c) {
        return c.decorationIfAbsent(TextDecoration.ITALIC, TextDecoration.State.FALSE);
    }

    public BlockKey key() {
        return key;
    }

    /** Menüde oyuncuya gösterilen teklif. */
    public Quote quote() {
        return quote;
    }

    /** Çift tıklamaya karşı: menü yalnızca bir kez onaylanabilir. */
    public boolean markUsed() {
        if (used) {
            return false;
        }
        used = true;
        return true;
    }

    @Override
    public Inventory getInventory() {
        return inventory;
    }
}
