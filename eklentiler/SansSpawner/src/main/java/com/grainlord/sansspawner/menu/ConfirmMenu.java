package com.grainlord.sansspawner.menu;

import com.grainlord.sansspawner.BlockKey;
import com.grainlord.sansspawner.FailMode;
import com.grainlord.sansspawner.Format;
import com.grainlord.sansspawner.Messages;
import com.grainlord.sansspawner.Quote;
import com.grainlord.sansspawner.SansSpawnerPlugin;
import net.kyori.adventure.text.Component;
import net.kyori.adventure.text.minimessage.tag.resolver.Placeholder;
import net.kyori.adventure.text.minimessage.tag.resolver.TagResolver;
import org.bukkit.Bukkit;
import org.bukkit.Material;
import org.bukkit.entity.EntityType;
import org.bukkit.entity.Player;
import org.bukkit.inventory.Inventory;
import org.bukkit.inventory.InventoryHolder;
import org.bukkit.inventory.ItemStack;

import java.util.List;

/**
 * 27 yuvalık onay menüsü:
 * <pre>
 *  ▒ ▒ ▒ ▒ ▒ ▒ ▒ ▒ ▒
 *  ▒ ▒ ✔ ▒ ❖ ▒ ✘ ▒ ▒      11 = Onayla · 13 = bilgi · 15 = Vazgeç
 *  ▒ ▒ ▒ ▒ ▒ ▒ ▒ ▒ ▒
 * </pre>
 */
public final class ConfirmMenu implements InventoryHolder {

    public static final int SLOT_CONFIRM = 11;
    public static final int SLOT_INFO = 13;
    public static final int SLOT_CANCEL = 15;

    private final BlockKey key;
    private final EntityType type;
    private final Inventory inventory;
    private boolean used;

    private ConfirmMenu(BlockKey key, EntityType type, Component title) {
        this.key = key;
        this.type = type;
        this.inventory = Bukkit.createInventory(this, 27, title);
    }

    public static void open(SansSpawnerPlugin plugin, Player p, BlockKey key, Quote q) {
        Messages m = plugin.messages();
        String failText = plugin.settings().failMode == FailMode.DESTROY
                ? m.raw("menu.fail-destroy")
                : m.raw("menu.fail-cooldown").replace("<time>", Format.duration(plugin.settings().cooldownSeconds));
        TagResolver r = plugin.service().resolvers(p, q, Placeholder.parsed("fail", failText));

        ConfirmMenu menu = new ConfirmMenu(key, q.entry().type(), m.get("menu.title", r));
        Inventory inv = menu.inventory;

        ItemStack filler = ItemStack.of(Material.GRAY_STAINED_GLASS_PANE);
        filler.editMeta(meta -> meta.displayName(Component.empty()));
        for (int i = 0; i < inv.getSize(); i++) {
            inv.setItem(i, filler);
        }
        inv.setItem(SLOT_CONFIRM, button(Material.LIME_CONCRETE, m.get("menu.confirm-name", r), m.list("menu.confirm-lore", r)));
        inv.setItem(SLOT_INFO, button(Material.SPAWNER, m.get("menu.info-name", r), m.list("menu.info-lore", r)));
        inv.setItem(SLOT_CANCEL, button(Material.RED_CONCRETE, m.get("menu.cancel-name", r), m.list("menu.cancel-lore", r)));
        p.openInventory(inv);
    }

    private static ItemStack button(Material mat, Component name, List<Component> lore) {
        ItemStack it = ItemStack.of(mat);
        it.editMeta(meta -> {
            meta.displayName(name);
            meta.lore(lore);
        });
        return it;
    }

    public BlockKey key() {
        return key;
    }

    public EntityType type() {
        return type;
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
