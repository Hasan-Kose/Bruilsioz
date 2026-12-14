package com.grainlord.sansspawner;

import com.grainlord.sansspawner.command.SansSpawnerCommand;
import com.grainlord.sansspawner.listener.SpawnerListener;
import com.grainlord.sansspawner.menu.MenuListener;
import io.papermc.paper.plugin.lifecycle.event.types.LifecycleEvents;
import org.bukkit.plugin.java.JavaPlugin;

import java.util.List;

public final class SansSpawnerPlugin extends JavaPlugin {

    private volatile Settings settings;
    private volatile Messages messages;
    private SpawnerService service;
    private AuditLog audit;
    private Stats stats;

    @Override
    public void onEnable() {
        saveDefaultConfig();
        reload();
        service = new SpawnerService(this);
        audit = new AuditLog(getDataFolder().toPath(), getLogger());
        stats = new Stats(getDataFolder(), getLogger());

        getServer().getPluginManager().registerEvents(new SpawnerListener(this), this);
        getServer().getPluginManager().registerEvents(new MenuListener(this), this);

        SansSpawnerCommand command = new SansSpawnerCommand(this);
        getLifecycleManager().registerEventHandler(LifecycleEvents.COMMANDS, event ->
                event.registrar().register("sansspawner", "Şans Spawner komutları", List.of("sspawner"), command));

        // Vault sağlayıcısı (Essentials) bazen bizden sonra kaydolur; ilk tick'te kontrol et.
        getServer().getScheduler().runTask(this, () -> {
            if (service.economy() == null) {
                getLogger().severe("Vault ekonomi sağlayıcısı bulunamadı! Akçe çekilemez; denemeler reddedilecek.");
            } else {
                getLogger().info("Ekonomi: " + service.economy().getName());
            }
        });
        if (getServer().getPluginManager().isPluginEnabled("PlaceholderAPI")) {
            new PapiExpansion(this).register();
            getLogger().info("PlaceholderAPI yer tutucuları kaydedildi: %sansspawner_...%");
        }
        getLogger().info(settings.spawners.size() + " spawner türü yüklendi; dünyalar: " + settings.enabledWorlds);
    }

    @Override
    public void onDisable() {
        if (stats != null) {
            stats.close();
        }
        if (audit != null) {
            audit.close();
        }
    }

    /** config.yml ve messages.yml'i yeniden okur. */
    public void reload() {
        reloadConfig();
        settings = new Settings(getConfig(), getLogger());
        messages = new Messages(this);
    }

    public Settings settings() {
        return settings;
    }

    public Messages messages() {
        return messages;
    }

    public SpawnerService service() {
        return service;
    }

    public Stats stats() {
        return stats;
    }

    public AuditLog audit() {
        return audit;
    }
}
