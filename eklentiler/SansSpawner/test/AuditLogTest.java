package com.grainlord.sansspawner;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.logging.Logger;
import java.util.regex.Pattern;

/**
 * Paper gerektirmez. Eklenti kökünde çalıştırma:
 * javac -encoding UTF-8 -d build/audit-test src/main/java/com/grainlord/sansspawner/AuditLog.java test/AuditLogTest.java
 * java -cp build/audit-test com.grainlord.sansspawner.AuditLogTest
 */
public final class AuditLogTest {
    private static final Pattern TIME = Pattern.compile("(?m)^\\d{4}-\\d{2}-\\d{2} \\d{2}:\\d{2}:\\d{2} \\| ");

    public static void main(String[] args) throws Exception {
        Path dir = Files.createTempDirectory("sans-spawner-audit-");
        Path file = dir.resolve("logs/spawner-transactions.log");
        Path identities = file.resolveSibling("spawner-identities.log");
        String prefix = "00000000-0000-0000-0000-000000000001 | Test | dünya 1 64 -2 | ZOMBIE"
                + " | cost=12.50 | chance=25.00 | roll=";
        String success = prefix + "3.0000 | SUCCESS";
        String error = prefix + "- | ECONOMY_ERROR(";
        try {
            AuditLog log = new AuditLog(dir, Logger.getAnonymousLogger());
            try {
                log.write(success);
                log.writeIdentity("id | WIN | dünya\n1");
                log.writeIdentity("id | PLACE | dünya");
                log.write(error + "İşlem\r\nhatası | ağ\nkesildi\ryeniden\u2028dene)");
                log.write(error + "Tek satır | ayrıntı)");
            } finally {
                log.close();
            }

            String nl = System.lineSeparator();
            String expected = success + nl
                    + error + "İşlem hatası | ağ kesildi yeniden dene)" + nl
                    + error + "Tek satır | ayrıntı)" + nl;
            String history = TIME.matcher(Files.readString(identities)).replaceAll("");
            if (!history.equals("id | WIN | dünya 1" + nl + "id | PLACE | dünya" + nl)) {
                throw new AssertionError("Kimlik geçmişi ayrı ve sıralı olmalı: " + history);
            }
            String actual = TIME.matcher(Files.readString(file)).replaceAll("");
            if (!expected.equals(actual)) {
                throw new AssertionError("Her deneme tek ve eksiksiz bir satır olmalı: " + actual);
            }
        } finally {
            Files.deleteIfExists(identities);
            Files.deleteIfExists(file);
            Files.deleteIfExists(file.getParent());
            Files.deleteIfExists(dir);
        }
    }
}
