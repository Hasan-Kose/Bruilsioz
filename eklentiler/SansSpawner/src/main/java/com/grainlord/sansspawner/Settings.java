package com.grainlord.sansspawner;

import org.bukkit.configuration.ConfigurationSection;
import org.bukkit.configuration.file.FileConfiguration;
import org.bukkit.entity.EntityType;

import java.util.Collections;
import java.util.EnumMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.logging.Logger;

/** config.yml'in değişmez anlık görüntüsü. /sansspawner reload yeni bir örnek üretir. */
public final class Settings {

    public enum ConfirmMode { GUI, CLICK_TWICE }

    public enum NaturalBreakMode { CANCEL, NO_DROP }

    public final String currencySymbol;
    public final FailMode failMode;
    public final long cooldownSeconds;
    public final double maxTotalChance;
    public final boolean requireShift;
    public final boolean hintOnRightClick;
    /** izin → bedel çarpanı (cost-multipliers) */
    public final Map<String, Double> costMultipliers;
    public final ConfirmMode confirmMode;
    public final int confirmSeconds;
    public final boolean blockNaturalBreak;
    public final NaturalBreakMode naturalBreakMode;
    public final boolean breakOpensMenu;
    public final boolean protectNaturalFromExplosions;
    public final boolean allowCreative;
    public final double maxDistance;
    public final boolean blockSpawnEggChange;
    public final Set<String> enabledWorlds;
    public final boolean silkPickup;
    public final boolean ownerOnly;
    public final boolean silkBonusEnabled;
    public final double silkDefaultBonus;
    public final boolean rankBonusEnabled;
    /** olay → ses (sounds bölümü); bkz. DEFAULT_SOUNDS */
    private final Map<String, SoundSpec> sounds;
    public final boolean auditLog;
    public final String itemName;
    public final List<String> itemLore;
    public final Map<EntityType, SpawnerEntry> spawners;

    /**
     * Ses olayları ve varsayılanları (sunucu ses sözlüğü): onay ekranı uyarı (çan), vazgeç tık,
     * bilgi pling, büyük ödül levelup, red köylü, bekleme bas, küçük başarı tecrübe küresi.
     */
    public static final Map<String, String> DEFAULT_SOUNDS = Map.ofEntries(
            Map.entry("menu-open", "block.bell.use 0.7 1.0"),
            Map.entry("menu-close", "ui.button.click 0.6 1.0"),
            Map.entry("confirm-prompt", "block.note_block.pling 0.8 1.2"),
            Map.entry("hint", "block.note_block.pling 0.3 1.6"),
            Map.entry("success", "entity.player.levelup 1.0 1.0"),
            Map.entry("success-extra", "item.totem.use 0.5 1.1"),
            Map.entry("fail", "block.anvil.destroy 0.8 1.0"),
            Map.entry("fail-extra", "block.glass.break 0.8 0.8"),
            Map.entry("no-money", "entity.villager.no 1.0 1.0"),
            Map.entry("deny", "entity.villager.no 1.0 1.0"),
            Map.entry("cooldown", "block.note_block.bass 1.0 0.8"),
            Map.entry("warning", "block.bell.use 0.5 1.4"),
            Map.entry("pickup", "entity.experience_orb.pickup 0.8 1.0"));

    public SoundSpec sound(String event) {
        return sounds.getOrDefault(event, SoundSpec.NONE);
    }

    public enum BossBarScope { GLOBAL, WORLD, PLAYER }

    public final boolean broadcastEnabled;
    public final SoundSpec broadcastSound;
    public final boolean bossBarEnabled;
    public final BossBarScope bossBarScope;
    public final int bossBarSeconds;
    public final net.kyori.adventure.bossbar.BossBar.Color bossBarColor;
    public final net.kyori.adventure.bossbar.BossBar.Overlay bossBarOverlay;
    public final boolean bossBarAnimate;
    public final int bossBarMaxConcurrent;

    /**
     * @param c        config.yml
     * @param spawners spawners.yml kökü (her anahtar bir EntityType)
     */
    public Settings(FileConfiguration c, ConfigurationSection spawners, Logger log) {
        currencySymbol = c.getString("settings.currency-symbol", "⛃");
        failMode = parseEnum(FailMode.class, c.getString("settings.fail-mode"), FailMode.DESTROY, "settings.fail-mode", log);
        cooldownSeconds = Math.max(0, c.getLong("settings.cooldown-seconds", 1800));
        maxTotalChance = clamp(c.getDouble("settings.max-total-chance", 85.0));
        requireShift = c.getBoolean("settings.require-shift-right-click", true);
        hintOnRightClick = c.getBoolean("settings.hint-on-right-click", true);
        Map<String, Double> mult = new java.util.LinkedHashMap<>();
        ConfigurationSection ms = c.getConfigurationSection("cost-multipliers");
        if (ms != null) {
            // İzin adlarındaki noktalar YAML'da iç içe bölüm oluşturur (hs.cag.3 → hs/cag/3);
            // bu yüzden derin anahtarlar gezilir ve yalnızca sayısal yapraklar alınır.
            for (String perm : ms.getKeys(true)) {
                if (ms.isConfigurationSection(perm)) {
                    continue;
                }
                double v = ms.getDouble(perm, -1);
                if (!(ms.isDouble(perm) || ms.isInt(perm) || ms.isLong(perm)) || v < 0) {
                    log.warning("config.yml: cost-multipliers." + perm + " geçerli bir sayı değil, atlandı.");
                    continue;
                }
                mult.put(perm, v);
            }
        }
        costMultipliers = Collections.unmodifiableMap(mult);
        confirmMode = parseEnum(ConfirmMode.class, c.getString("settings.confirm-mode"), ConfirmMode.GUI, "settings.confirm-mode", log);
        confirmSeconds = Math.max(1, c.getInt("settings.confirm-seconds", 5));
        blockNaturalBreak = c.getBoolean("settings.block-normal-break-on-natural", true);
        naturalBreakMode = parseEnum(NaturalBreakMode.class, c.getString("settings.natural-break-mode"), NaturalBreakMode.CANCEL, "settings.natural-break-mode", log);
        breakOpensMenu = c.getBoolean("settings.break-opens-menu", true);
        protectNaturalFromExplosions = c.getBoolean("settings.protect-natural-from-explosions", true);
        allowCreative = c.getBoolean("settings.allow-creative", false);
        maxDistance = Math.max(1.0, c.getDouble("settings.max-distance", 6.0));
        blockSpawnEggChange = c.getBoolean("settings.block-spawn-egg-change", true);
        enabledWorlds = Collections.unmodifiableSet(new HashSet<>(c.getStringList("worlds.enabled-worlds")));
        silkPickup = c.getBoolean("player-placed.silk-touch-pickup", true);
        ownerOnly = c.getBoolean("player-placed.owner-only", false);
        silkBonusEnabled = c.getBoolean("bonuses.silk-touch.enabled", true);
        silkDefaultBonus = c.getDouble("bonuses.silk-touch.default-bonus", 10.0);
        rankBonusEnabled = c.getBoolean("bonuses.rank.enabled", true);
        Map<String, SoundSpec> snd = new java.util.HashMap<>();
        for (Map.Entry<String, String> e : DEFAULT_SOUNDS.entrySet()) {
            String path = "sounds." + e.getKey();
            snd.put(e.getKey(), SoundSpec.parse(c.getString(path, e.getValue()), path, log));
        }
        sounds = Collections.unmodifiableMap(snd);
        auditLog = c.getBoolean("audit-log.enabled", true);
        itemName = c.getString("item.name", "<!italic><mob>");
        itemLore = List.copyOf(c.getStringList("item.lore"));

        Map<EntityType, SpawnerEntry> map = new EnumMap<>(EntityType.class);
        ConfigurationSection sec = spawners;
        if (sec != null) {
            for (String key : sec.getKeys(false)) {
                if (FileUpdater.KEY.equals(key)) {
                    continue;
                }
                EntityType type;
                try {
                    type = EntityType.valueOf(key.toUpperCase(Locale.ROOT));
                } catch (IllegalArgumentException e) {
                    log.warning("spawners.yml: " + key + " geçerli bir EntityType değil, atlandı.");
                    continue;
                }
                ConfigurationSection s = sec.getConfigurationSection(key);
                if (s == null) {
                    continue;
                }
                double cost = s.getDouble("cost", -1);
                if (cost < 0) {
                    log.warning("spawners.yml: " + key + ".cost eksik ya da negatif, atlandı.");
                    continue;
                }
                map.put(type, new SpawnerEntry(
                        type,
                        s.getString("display-name", key),
                        cost,
                        clamp(s.getDouble("chance", 0.0)),
                        s.contains("silk-bonus") ? s.getDouble("silk-bonus") : silkDefaultBonus,
                        s.getBoolean("broadcast-on-win", true)));
            }
        }
        this.spawners = Collections.unmodifiableMap(map);

        broadcastEnabled = c.getBoolean("announcements.broadcast.enabled", true);
        broadcastSound = SoundSpec.parse(c.getString("announcements.broadcast.sound", "block.note_block.pling 0.7 1.0"),
                "announcements.broadcast.sound", log);
        bossBarEnabled = c.getBoolean("announcements.bossbar.enabled", true);
        bossBarScope = parseEnum(BossBarScope.class, c.getString("announcements.bossbar.scope"), BossBarScope.GLOBAL,
                "announcements.bossbar.scope", log);
        bossBarSeconds = Math.max(1, c.getInt("announcements.bossbar.duration-seconds", 7));
        bossBarColor = parseEnum(net.kyori.adventure.bossbar.BossBar.Color.class, c.getString("announcements.bossbar.color"),
                net.kyori.adventure.bossbar.BossBar.Color.YELLOW, "announcements.bossbar.color", log);
        bossBarOverlay = parseEnum(net.kyori.adventure.bossbar.BossBar.Overlay.class, c.getString("announcements.bossbar.overlay"),
                net.kyori.adventure.bossbar.BossBar.Overlay.PROGRESS, "announcements.bossbar.overlay", log);
        bossBarAnimate = c.getBoolean("announcements.bossbar.animate-progress", true);
        bossBarMaxConcurrent = Math.max(1, c.getInt("announcements.bossbar.max-concurrent", 2));
    }

    private static double clamp(double v) {
        return Math.max(0.0, Math.min(100.0, v));
    }

    private static <E extends Enum<E>> E parseEnum(Class<E> cls, String raw, E def, String path, Logger log) {
        if (raw == null) {
            return def;
        }
        try {
            return Enum.valueOf(cls, raw.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            log.warning("config.yml: " + path + " değeri '" + raw + "' geçersiz, " + def + " kullanılıyor.");
            return def;
        }
    }
}
