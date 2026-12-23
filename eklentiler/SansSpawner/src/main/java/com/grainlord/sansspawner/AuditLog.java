package com.grainlord.sansspawner;

import java.io.BufferedWriter;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.logging.Logger;
import java.util.regex.Pattern;

/**
 * logs/spawner-transactions.log — her deneme bir satır.
 * Yazma tek iş parçacıklı bir kuyrukta yapılır; ana iş parçacığı diske beklemez.
 */
public final class AuditLog {

    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");
    private static final Pattern LINE_BREAK = Pattern.compile("\\R");

    private final Path file;
    private final Logger logger;
    private final ExecutorService writer = Executors.newSingleThreadExecutor(r -> {
        Thread t = new Thread(r, "SansSpawner-AuditLog");
        t.setDaemon(true);
        return t;
    });

    public AuditLog(Path dataFolder, Logger logger) {
        this.file = dataFolder.resolve("logs").resolve("spawner-transactions.log");
        this.logger = logger;
    }

    public void write(String line) {
        // Vault hata metni birden fazla satır içerse de her deneme tek kayıt olmalı.
        append(file, line);
    }

    /** Kimlik hareketleri ekonomi raporundaki işlem sayısına karışmaz. */
    public void writeIdentity(String line) {
        append(file.resolveSibling("spawner-identities.log"), line);
    }

    private void append(Path target, String line) {
        String stamped = LocalDateTime.now().format(TIME) + " | "
                + LINE_BREAK.matcher(line).replaceAll(" ") + System.lineSeparator();
        writer.execute(() -> {
            try {
                Files.createDirectories(target.getParent());
                try (BufferedWriter w = Files.newBufferedWriter(target, StandardCharsets.UTF_8,
                        StandardOpenOption.CREATE, StandardOpenOption.APPEND)) {
                    w.write(stamped);
                }
            } catch (IOException e) {
                logger.warning("İşlem kaydı yazılamadı: " + e.getMessage());
            }
        });
    }

    public void close() {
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
