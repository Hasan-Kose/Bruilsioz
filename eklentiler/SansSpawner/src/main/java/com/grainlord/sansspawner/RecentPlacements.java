package com.grainlord.sansspawner;

import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.NoSuchFileException;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.LinkedHashMap;
import java.util.UUID;
import java.util.concurrent.locks.ReentrantLock;
import java.util.logging.Logger;
import java.util.zip.CRC32;

/** Yalnızca çakışma uyarısına yardımcı olan konumlar. */
public final class RecentPlacements {
    private static final int LIMIT = 4096;
    private static final int MAGIC = 0x53535001; // SSP, sürüm 1
    private static final int RECORD = 4 * Long.BYTES + 3 * Integer.BYTES;
    private static final int OVERHEAD = 2 * Integer.BYTES; // başlık ve CRC32
    private static final int MAX_BYTES = LIMIT * RECORD + OVERHEAD;

    private final Path file;
    private final Logger logger;
    private final LinkedHashMap<UUID, BlockKey> positions = new LinkedHashMap<>();
    // Dosya yazımları sırayla yapılır. Yerleştirme yalnızca kısa bellek kopyasını bekler.
    private final ReentrantLock writer = new ReentrantLock();
    private boolean loaded;
    private boolean readFailed;
    private boolean dirty;

    RecentPlacements(Path folder, Logger logger) {
        file = folder.resolve("recent-placements.bin");
        this.logger = logger;
    }

    public synchronized BlockKey remember(UUID id, BlockKey here) {
        BlockKey previous = positions.putLast(id, here);
        if (positions.size() > LIMIT) positions.pollFirstEntry();
        dirty = true;
        return previous;
    }

    private static int checksum(byte[] bytes) {
        CRC32 crc = new CRC32();
        crc.update(bytes, 0, bytes.length - Integer.BYTES);
        return (int) crc.getValue();
    }

    synchronized void load() {
        if (loaded) return;
        loaded = true;
        try (var input = Files.newInputStream(file, LinkOption.NOFOLLOW_LINKS)) {
            byte[] bytes = input.readNBytes(MAX_BYTES + 1);
            ByteBuffer data = ByteBuffer.wrap(bytes);
            if (bytes.length < OVERHEAD || bytes.length > MAX_BYTES
                    || (bytes.length - OVERHEAD) % RECORD != 0 || data.getInt() != MAGIC
                    || data.getInt(bytes.length - Integer.BYTES) != checksum(bytes)) {
                throw new IOException("Geçersiz dosya biçimi veya sağlama toplamı");
            }
            var restored = new LinkedHashMap<UUID, BlockKey>();
            while (data.remaining() > Integer.BYTES) {
                UUID id = new UUID(data.getLong(), data.getLong());
                UUID world = new UUID(data.getLong(), data.getLong());
                BlockKey key = new BlockKey(world, data.getInt(), data.getInt(), data.getInt());
                if (restored.put(id, key) != null) throw new IOException("Tekrarlanan spawner kimliği");
            }
            positions.putAll(restored);
        } catch (NoSuchFileException missing) {
            // İlk açılışta kayıt bulunmaz.
        } catch (IOException error) {
            readFailed = true;
            logger.warning("Spawner konumları okunamadı. Dosya korunacak, takip bellekte sürecek. " + error.getMessage());
        }
    }

    void checkpoint() {
        if (!writer.tryLock()) return;
        try {
            writeSnapshot();
        } finally {
            writer.unlock();
        }
    }

    /** Kapanışta devam eden yazımı bekle ve varsa son değişiklikleri kaydet. */
    void save() {
        writer.lock();
        try {
            writeSnapshot();
        } finally {
            writer.unlock();
        }
    }

    private void writeSnapshot() {
        LinkedHashMap<UUID, BlockKey> snapshot;
        synchronized (this) {
            if (!loaded || readFailed || !dirty) return;
            snapshot = new LinkedHashMap<>(positions);
            dirty = false;
        }
        ByteBuffer data = ByteBuffer.allocate(OVERHEAD + snapshot.size() * RECORD);
        data.putInt(MAGIC);
        snapshot.forEach((id, key) -> {
            data.putLong(id.getMostSignificantBits()).putLong(id.getLeastSignificantBits());
            data.putLong(key.world().getMostSignificantBits()).putLong(key.world().getLeastSignificantBits());
            data.putInt(key.x()).putInt(key.y()).putInt(key.z());
        });
        data.putInt(checksum(data.array()));
        try {
            Path tmp = Files.createTempFile(file.getParent(), "recent-placements-", ".tmp");
            try {
                Files.write(tmp, data.array());
                Files.move(tmp, file, StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
            } finally {
                Files.deleteIfExists(tmp);
            }
        } catch (IOException error) {
            synchronized (this) {
                dirty = true;
            }
            logger.warning("Spawner konumları kaydedilemedi. " + error.getMessage());
        }
    }
}
