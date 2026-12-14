package com.grainlord.sansspawner;

import net.kyori.adventure.audience.Audience;
import net.kyori.adventure.key.Key;
import net.kyori.adventure.sound.Sound;

import java.util.Locale;
import java.util.logging.Logger;

/**
 * config.yml'deki bir ses: {@code "ad"}, {@code "ad ses"} ya da {@code "ad ses perde"}.
 * Ad Minecraft ses anahtarıdır (block.note_block.pling); BLOCK_NOTE_BLOCK_PLING biçimi de kabul edilir.
 * Boş metin sesi kapatır.
 */
public record SoundSpec(Sound sound) {

    public static final SoundSpec NONE = new SoundSpec(null);

    public static SoundSpec parse(String raw, String path, Logger log) {
        if (raw == null || raw.isBlank()) {
            return NONE;
        }
        String[] parts = raw.trim().split("\\s+");
        String name = parts[0];
        if (name.equals(name.toUpperCase(Locale.ROOT)) && name.contains("_") && !name.contains(".")) {
            // Bukkit sabit adı → anahtar: BLOCK_NOTE_BLOCK_PLING → minecraft:block.note_block.pling
            String k = toKey(name);
            if (k == null) {
                log.warning("config.yml: " + path + " bilinmeyen ses: '" + raw + "', ses kapatıldı.");
                return NONE;
            }
            name = k;
        }
        float volume = 1.0f;
        float pitch = 1.0f;
        try {
            if (parts.length > 1) {
                volume = Float.parseFloat(parts[1].replace(',', '.'));
            }
            if (parts.length > 2) {
                pitch = Float.parseFloat(parts[2].replace(',', '.'));
            }
        } catch (NumberFormatException e) {
            log.warning("config.yml: " + path + " ses yüksekliği/perdesi sayı değil: '" + raw + "'");
        }
        Key key;
        try {
            key = Key.key(name.toLowerCase(Locale.ROOT));
        } catch (Exception e) {
            log.warning("config.yml: " + path + " geçersiz ses adı: '" + raw + "', ses kapatıldı.");
            return NONE;
        }
        return new SoundSpec(Sound.sound(key, Sound.Source.MASTER, Math.max(0f, volume), Math.max(0.5f, Math.min(2f, pitch))));
    }

    /** Bukkit Sound sabit adı (BLOCK_NOTE_BLOCK_PLING) → ses anahtarı; bulunamazsa null. */
    private static String toKey(String constant) {
        try {
            Object v = org.bukkit.Sound.class.getField(constant).get(null);
            if (v instanceof net.kyori.adventure.key.Keyed k) {
                return k.key().asString();
            }
        } catch (ReflectiveOperationException | RuntimeException ignored) {
            // aşağıda uyarı verilir
        }
        return null;
    }

    public void play(Audience to) {
        if (sound != null) {
            to.playSound(sound, Sound.Emitter.self());
        }
    }

    public boolean enabled() {
        return sound != null;
    }
}
