package lab;

import org.bukkit.event.EventHandler;
import org.bukkit.event.EventPriority;
import org.bukkit.event.Listener;
import org.bukkit.event.world.ChunkEvent;
import org.bukkit.event.world.ChunkLoadEvent;
import org.bukkit.event.world.ChunkUnloadEvent;
import org.bukkit.plugin.java.JavaPlugin;

// Yalnızca testteki spawner bölgesini gözlemle. Aynı tick içindeki yüklemeler de kayda girer.
public final class ChunkProbe extends JavaPlugin implements Listener {
    @Override
    public void onEnable() {
        getServer().getPluginManager().registerEvents(this, this);
    }

    private boolean target(ChunkEvent e) {
        return e.getWorld().getName().equals("world")
                && e.getChunk().getX() == 0 && e.getChunk().getZ() == 0;
    }

    @EventHandler(priority = EventPriority.MONITOR)
    public void unload(ChunkUnloadEvent e) {
        if (target(e)) getLogger().info("UNLOAD");
    }

    @EventHandler(priority = EventPriority.MONITOR)
    public void load(ChunkLoadEvent e) {
        if (target(e)) getLogger().info("LOAD");
    }
}
