package com.grainlord.sansspawner;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.UUID;
import java.util.logging.Level;
import java.util.logging.Logger;

public final class RecentPlacementsTest {
    private static final UUID WORLD = UUID.randomUUID();
    private static final Logger LOG = Logger.getAnonymousLogger();

    private static void check(boolean ok, String message) {
        if (!ok) throw new AssertionError(message);
    }

    private static RecentPlacements open(Path dir) {
        RecentPlacements index = new RecentPlacements(dir, LOG);
        index.load();
        return index;
    }

    public static void main(String[] args) throws Exception {
        LOG.setLevel(Level.OFF);
        Path dir = Files.createTempDirectory("spawner-index-");
        Path file = dir.resolve("recent-placements.bin");
        try {
            RecentPlacements index = open(dir);
            index.save();
            check(!Files.exists(file), "Boş dizin için dosya oluşturuldu");
            for (int i = 0; i < 4096; i++) {
                index.remember(new UUID(0, i), new BlockKey(WORLD, i, -60, -i));
            }
            UUID first = new UUID(0, 0);
            BlockKey moved = new BlockKey(UUID.randomUUID(), -17, -60, 31);
            index.remember(first, moved);
            index.save();
            byte[] valid = Files.readAllBytes(file);
            check(valid.length <= 181000, "Boyut sınırı aşıldı");

            RecentPlacements restored = open(dir);
            restored.remember(UUID.randomUUID(), moved);
            check(moved.equals(restored.remember(first, moved)), "Son konum veya dünya UUID'si kayboldu");
            check(restored.remember(new UUID(0, 1), moved) == null, "En eski kayıt çıkarılmadı");
            restored.load();
            check(moved.equals(restored.remember(new UUID(0, 1), moved)), "Reload güncel kaydı ezdi");

            byte[] changed = valid.clone();
            changed[changed.length / 2] ^= 1;
            for (byte[] bad : new byte[][] { changed, Arrays.copyOf(valid, valid.length - 1),
                    new byte[200000], new byte[0] }) {
                Files.write(file, bad);
                RecentPlacements broken = open(dir);
                check(broken.remember(new UUID(0, 2), moved) == null, "Hatalı dosya kısmen yüklendi");
                broken.save();
                check(Arrays.equals(bad, Files.readAllBytes(file)), "Hatalı dosyanın üzerine yazıldı");
            }
        } finally {
            Files.deleteIfExists(file);
            Files.delete(dir);
        }
    }
}
