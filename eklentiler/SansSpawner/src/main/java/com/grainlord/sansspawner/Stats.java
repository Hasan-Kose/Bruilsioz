package com.grainlord.sansspawner;

import org.bukkit.configuration.ConfigurationSection;
import org.bukkit.configuration.file.YamlConfiguration;
import org.bukkit.entity.EntityType;

import java.io.File;
import java.io.IOException;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.logging.Logger;

/**
 * Deneme sayaçları: tür başına ve oyuncu başına deneme, başarı ve harcanan akçe.
 * Yalnızca zarın atıldığı denemeler sayılır (yetersiz bakiye ve ödeme hatası sayılmaz).
 * stats.yml'e değişiklik oldukça arka planda yazılır.
 */
public final class Stats {

    /** Değiştirilebilir sayaç. Yalnızca ana iş parçacığında güncellenir. */
    public static final class Counter {
        public long attempts;
        public long successes;
        public double spent;

        public double successRate() {
            return attempts == 0 ? 0 : successes * 100.0 / attempts;
        }

        Counter copy() {
            Counter c = new Counter();
            c.attempts = attempts;
            c.successes = successes;
            c.spent = spent;
            return c;
        }
    }

    private final File file;
    private final Logger logger;
    private final Map<EntityType, Counter> byType = new EnumMap<>(EntityType.class);
    private final Map<UUID, Counter> byPlayer = new HashMap<>();
    private final ExecutorService writer = Executors.newSingleThreadExecutor(r -> {
        Thread t = new Thread(r, "SansSpawner-Stats");
        t.setDaemon(true);
        return t;
    });

    public Stats(File dataFolder, Logger logger) {
        this.file = new File(dataFolder, "stats.yml");
        this.logger = logger;
        load();
    }

    private void load() {
        if (!file.exists()) {
            return;
        }
        YamlConfiguration y = YamlConfiguration.loadConfiguration(file);
        ConfigurationSection types = y.getConfigurationSection("types");
        if (types != null) {
            for (String k : types.getKeys(false)) {
                try {
                    byType.put(EntityType.valueOf(k), read(types.getConfigurationSection(k)));
                } catch (IllegalArgumentException ignored) {
                    // artık var olmayan tür
                }
            }
        }
        ConfigurationSection players = y.getConfigurationSection("players");
        if (players != null) {
            for (String k : players.getKeys(false)) {
                try {
                    byPlayer.put(UUID.fromString(k), read(players.getConfigurationSection(k)));
                } catch (IllegalArgumentException ignored) {
                    // bozuk UUID
                }
            }
        }
    }

    private static Counter read(ConfigurationSection s) {
        Counter c = new Counter();
        if (s != null) {
            c.attempts = s.getLong("attempts");
            c.successes = s.getLong("successes");
            c.spent = s.getDouble("spent");
        }
        return c;
    }

    public void record(UUID player, EntityType type, boolean success, double spent) {
        for (Counter c : new Counter[]{
                byType.computeIfAbsent(type, t -> new Counter()),
                byPlayer.computeIfAbsent(player, p -> new Counter())}) {
            c.attempts++;
            if (success) {
                c.successes++;
            }
            c.spent += spent;
        }
        saveAsync();
    }

    public Map<EntityType, Counter> types() {
        return byType;
    }

    public Counter player(UUID uuid) {
        Counter c = byPlayer.get(uuid);
        return c == null ? new Counter() : c;
    }

    public Counter total() {
        Counter t = new Counter();
        for (Counter c : byType.values()) {
            t.attempts += c.attempts;
            t.successes += c.successes;
            t.spent += c.spent;
        }
        return t;
    }

    /** Anlık görüntüyü ana iş parçacığında alır, diske arka planda yazar. */
    public void saveAsync() {
        YamlConfiguration y = snapshot();
        writer.execute(() -> write(y));
    }

    private YamlConfiguration snapshot() {
        YamlConfiguration y = new YamlConfiguration();
        y.options().setHeader(java.util.List.of(
                "Şans Spawner deneme istatistikleri. Elle düzenlemeyin; silinirse sıfırdan başlar."));
        byType.forEach((t, c) -> put(y, "types." + t.name(), c.copy()));
        byPlayer.forEach((u, c) -> put(y, "players." + u, c.copy()));
        return y;
    }

    private static void put(YamlConfiguration y, String path, Counter c) {
        y.set(path + ".attempts", c.attempts);
        y.set(path + ".successes", c.successes);
        y.set(path + ".spent", Double.parseDouble(String.format(Locale.ROOT, "%.2f", c.spent)));
    }

    private void write(YamlConfiguration y) {
        try {
            File tmp = new File(file.getParentFile(), "stats.yml.tmp");
            y.save(tmp);
            if (!tmp.renameTo(file)) {
                java.nio.file.Files.move(tmp.toPath(), file.toPath(), java.nio.file.StandardCopyOption.REPLACE_EXISTING);
            }
        } catch (IOException e) {
            logger.warning("stats.yml yazılamadı: " + e.getMessage());
        }
    }

    public void close() {
        YamlConfiguration y = snapshot();
        writer.execute(() -> write(y));
        writer.shutdown();
        try {
            if (!writer.awaitTermination(5, TimeUnit.SECONDS)) {
                writer.shutdownNow();
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }
}
