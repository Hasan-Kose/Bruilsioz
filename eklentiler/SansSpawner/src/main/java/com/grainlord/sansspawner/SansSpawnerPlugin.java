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
    private RecentPlacements placements;
    private Stats stats;
    private WinAnnouncer bossBars;

    @Override
    public void onEnable() {
        placements = new RecentPlacements(getDataFolder().toPath(), getLogger());
        saveDefaultConfig();
        reload();
        service = new SpawnerService(this);
        audit = new AuditLog(getDataFolder().toPath(), getLogger());
        getServer().getScheduler().runTaskTimerAsynchronously(this, () -> {
            if (settings.auditLog) placements.checkpoint();
        }, 200L, 200L);
        stats = new Stats(getDataFolder(), getLogger());
        bossBars = new WinAnnouncer(this);

        getServer().getPluginManager().registerEvents(new SpawnerListener(this, placements), this);
        getServer().getPluginManager().registerEvents(new MenuListener(this), this);
        getServer().getPluginManager().registerEvents(bossBars, this);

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
        if (bossBars != null) {
            bossBars.clearAll();
        }
        if (stats != null) {
            stats.close();
        }
        if (settings != null && settings.auditLog) {
            placements.save();
        }
        if (audit != null) {
            audit.close();
        }
    }

    /** config.yml, spawners.yml ve messages.yml'i yeniden okur; açık BossBar'ları kaldırır. */
    public void reload() {
        FileUpdater updater = new FileUpdater(this);
        updater.update("config.yml");
        reloadConfig();
        ensureSpawnersFile();
        updater.update("spawners.yml");
        org.bukkit.configuration.ConfigurationSection spawners = org.bukkit.configuration.file.YamlConfiguration
                .loadConfiguration(new java.io.File(getDataFolder(), "spawners.yml"));
        if (spawners.getKeys(false).isEmpty() && getConfig().isConfigurationSection("spawners")) {
            spawners = getConfig().getConfigurationSection("spawners");
        }
        Settings previous = settings;
        settings = new Settings(getConfig(), spawners, getLogger());
        if (settings.auditLog) {
            placements.load();
        }
        updater.update("messages.yml");
        messages = new Messages(this, settings);
        if (service != null) {
            service.onSettingsReloaded(previous);
        }
        if (bossBars != null) {
            bossBars.clearAll();
        }
    }

    /**
     * spawners.yml'in var olmasını sağlar. Dosya yoksa: eski sürümlerin config.yml'indeki spawners bölümü varsa
     * aynen taşınır (sunucunun kendi fiyatları korunur), yoksa varsayılan dosya yazılır.
     */
    private void ensureSpawnersFile() {
        java.io.File file = new java.io.File(getDataFolder(), "spawners.yml");
        if (!file.exists()) {
            org.bukkit.configuration.ConfigurationSection old = getConfig().getConfigurationSection("spawners");
            if (old != null && !old.getKeys(false).isEmpty()) {
                org.bukkit.configuration.file.YamlConfiguration y = new org.bukkit.configuration.file.YamlConfiguration();
                for (String k : old.getKeys(false)) {
                    y.set(k, old.get(k));
                }
                try {
                    y.save(file);
                    getLogger().warning("config.yml içindeki spawners bölümü spawners.yml dosyasına taşındı ("
                            + old.getKeys(false).size() + " tür). config.yml'deki eski bölümü silebilirsiniz; artık okunmuyor.");
                } catch (java.io.IOException e) {
                    getLogger().severe("spawners.yml yazılamadı: " + e.getMessage());
                }
            } else {
                saveResource("spawners.yml", false);
            }
        }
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

    public WinAnnouncer announcer() {
        return bossBars;
    }

    public Stats stats() {
        return stats;
    }

    public AuditLog audit() {
        return audit;
    }
}
