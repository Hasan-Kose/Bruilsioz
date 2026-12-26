package com.grainlord.sansspawner;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Comparator;
import java.util.UUID;
import java.util.logging.Logger;

/** Geçici dizinle, Paper çalıştırmadan işlem kaydı ve yarıda kalma kontrolleri. */
public final class ConsumptionGuardTest {
    private static void rejected(ConsumptionGuard guard, BlockKey key, String saved) throws IOException {
        try {
            guard.reserve(key, saved);
            throw new AssertionError("İşlem durdurulmalıydı: " + key.world());
        } catch (IOException expected) {
            // Uyuşmazlık veya bekleyen işlem varken yeni rezervasyon açılamaz.
        }
    }

    public static void main(String[] args) throws Exception {
        Path root = Files.createTempDirectory("consumption-test-");
        try {
            Logger log = Logger.getAnonymousLogger();
            ConsumptionGuard guard = new ConsumptionGuard(root, log);
            UUID world = UUID.randomUUID();
            BlockKey a = new BlockKey(world, -1, -60, 2);
            BlockKey b = new BlockKey(world, -2, -60, 2);
            var first = guard.reserve(a, null);
            rejected(new ConsumptionGuard(root, log), a, null);
            first.publish();
            String saved = first.token().toString();
            guard = new ConsumptionGuard(root, log);
            rejected(guard, a, null);
            rejected(guard, a, UUID.randomUUID().toString());
            guard.cancel(guard.reserve(a, saved));
            if (!saved.equals(Files.readString(first.receipt()))) throw new AssertionError("Önceki kayıt kayboldu");
            guard.cancel(guard.reserve(new BlockKey(UUID.randomUUID(), -1, -60, 2), null));
            guard.reserve(b, null).publish();
            rejected(guard, b, saved);
            var next = guard.reserve(a, saved);
            next.publish();
            rejected(guard, a, saved);
            guard.cancel(guard.reserve(a, next.token().toString()));
            Files.writeString(next.receipt(), next.token() + "!");
            rejected(guard, a, next.token().toString());
            Files.delete(next.receipt());
            rejected(guard, a, next.token().toString());
        } finally {
            try (var paths = Files.walk(root)) {
                for (Path p : paths.sorted(Comparator.reverseOrder()).toList()) Files.delete(p);
            }
        }
    }
}
