package com.grainlord.sansspawner.menu;

import com.grainlord.sansspawner.SansSpawnerPlugin;
import org.bukkit.entity.Player;
import org.bukkit.event.EventHandler;
import org.bukkit.event.EventPriority;
import org.bukkit.event.Listener;
import org.bukkit.event.inventory.ClickType;
import org.bukkit.event.inventory.InventoryClickEvent;
import org.bukkit.event.inventory.InventoryCloseEvent;
import org.bukkit.event.inventory.InventoryDragEvent;

public final class MenuListener implements Listener {

    private final SansSpawnerPlugin plugin;

    public MenuListener(SansSpawnerPlugin plugin) {
        this.plugin = plugin;
    }

    @EventHandler(priority = EventPriority.HIGHEST)
    public void onClick(InventoryClickEvent e) {
        if (!(e.getView().getTopInventory().getHolder(false) instanceof ConfirmMenu menu)) {
            return;
        }
        e.setCancelled(true);
        if (!(e.getWhoClicked() instanceof Player p) || e.getClickedInventory() != e.getView().getTopInventory()) {
            return;
        }
        if (e.getClick() != ClickType.LEFT) {
            return;
        }
        int slot = e.getSlot();
        if (slot == ConfirmMenu.SLOT_CONFIRM) {
            if (!menu.markUsed()) {
                return;
            }
            p.closeInventory();
            plugin.service().execute(p, menu.key(), menu.quote());
        } else if (slot == ConfirmMenu.SLOT_CANCEL) {
            menu.markUsed();
            p.closeInventory();
            plugin.messages().send(p, "cancelled");
        }
    }

    @EventHandler(priority = EventPriority.HIGHEST)
    public void onDrag(InventoryDragEvent e) {
        if (e.getView().getTopInventory().getHolder(false) instanceof ConfirmMenu) {
            e.setCancelled(true);
        }
    }

    /** Menü kapanınca gösterge animasyonu durur. */
    @EventHandler
    public void onClose(InventoryCloseEvent e) {
        if (e.getInventory().getHolder(false) instanceof ConfirmMenu menu) {
            menu.stopAnimation();
        }
    }
}
