package com.grainlord.sansspawner;

import org.bukkit.NamespacedKey;
import org.bukkit.block.Block;
import org.bukkit.persistence.PersistentDataType;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.NoSuchFileException;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.nio.file.StandardOpenOption;
import java.util.UUID;
import java.util.logging.Logger;

/**
 * Dünya kaydı geri sarılırsa aynı doğal spawner'dan ikinci ödül çıkmasını engeller.
 * İşaret blokta değil chunk'ta kalır. Normal bir yeni blok aynı konumda kullanılabilir.
 * Kayıt oyuncu bilgisi içermez ve isteğe bağlı denetim günlüğüne bağlı değildir.
 */
final class ConsumptionGuard {
    private final Path root;
    private final Logger logger;

    ConsumptionGuard(Path folder, Logger logger) {
        this.root = folder.resolve("consumption");
        this.logger = logger;
    }

    private static NamespacedKey marker(BlockKey k) {
        return new NamespacedKey("sansspawner", "used/" + (k.x() & 15) + "/" + k.y() + "/" + (k.z() & 15));
    }

    Ticket reserve(Block block, BlockKey k) throws IOException {
        var data = block.getChunk().getPersistentDataContainer();
        var key = marker(k);
        if (data.has(key) && !data.has(key, PersistentDataType.STRING)) {
            throw new IOException("Chunk işaretinin türü geçersiz");
        }
        return reserve(k, data.get(key, PersistentDataType.STRING));
    }

    // Her konum için yalnızca son işlem tutulur. Diğer konumlardaki işlemler bunu örtemez.
    Ticket reserve(BlockKey k, String saved) throws IOException {
        Path dir = root.resolve(k.world().toString()).resolve((k.x() >> 4) + "_" + (k.z() >> 4));
        String name = k.x() + "_" + k.y() + "_" + k.z();
        Path receipt = dir.resolve(name + ".id");
        Path pending = dir.resolve(name + ".pending");
        Files.createDirectories(dir);
        try (var input = Files.newInputStream(receipt, LinkOption.NOFOLLOW_LINKS)) {
            if (saved == null || saved.length() != 36 ||
                    !saved.equals(new String(input.readNBytes(37), java.nio.charset.StandardCharsets.US_ASCII))) {
                throw new IOException("Dünya kaydı son tüketimle eşleşmiyor");
            }
        } catch (NoSuchFileException missing) {
            if (saved != null) throw new IOException("Tüketim kaydı eksik", missing);
        }
        UUID token = UUID.randomUUID();
        // Yarım kalan işlemde CREATE_NEW reddedilir. Belirsiz durumda otomatik silme veya iade yok.
        Files.writeString(pending, token.toString(), StandardOpenOption.CREATE_NEW, StandardOpenOption.WRITE);
        return new Ticket(pending, receipt, token);
    }

    record Ticket(Path pending, Path receipt, UUID token) {
        void publish() throws IOException {
            Files.move(pending, receipt, StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
        }
    }

    void cancel(Ticket ticket) {
        try {
            Files.delete(ticket.pending());
        } catch (IOException e) {
            logger.severe("Bekleyen işlem temizlenemedi: " + ticket.pending() + " (" + e + ")");
        }
    }

    void consumed(Ticket ticket, Block block, BlockKey k) {
        try {
            ticket.publish();
            block.getChunk().getPersistentDataContainer().set(marker(k), PersistentDataType.STRING, ticket.token().toString());
        } catch (IOException | RuntimeException e) {
            // Blok zaten tüketildi. Bekleyen dosya veya uyuşmayan işaret tekrar ödemeyi önler.
            logger.severe("Tüketim işareti kaydedilemedi: " + ticket.receipt() + " (" + e + ")");
        }
    }
}
