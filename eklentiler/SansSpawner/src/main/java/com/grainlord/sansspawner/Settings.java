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
    public final String soundSuccess;
    public final String soundSuccessExtra;
    public final String soundFail;
    public final String soundFailExtra;
    public final String soundNoMoney;
    public final String soundMenuOpen;
    public final boolean auditLog;
    public final String itemName;
    public final List<String> itemLore;
    public final Map<EntityType, SpawnerEntry> spawners;

    public Settings(FileConfiguration c, Logger log) {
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
        soundSuccess = c.getString("sounds.success", "");
        soundSuccessExtra = c.getString("sounds.success-extra", "");
        soundFail = c.getString("sounds.fail", "");
        soundFailExtra = c.getString("sounds.fail-extra", "");
        soundNoMoney = c.getString("sounds.no-money", "");
        soundMenuOpen = c.getString("sounds.menu-open", "");
        auditLog = c.getBoolean("audit-log.enabled", true);
        itemName = c.getString("item.name", "<!italic><mob>");
        itemLore = List.copyOf(c.getStringList("item.lore"));

        Map<EntityType, SpawnerEntry> map = new EnumMap<>(EntityType.class);
        ConfigurationSection sec = c.getConfigurationSection("spawners");
        if (sec != null) {
            for (String key : sec.getKeys(false)) {
                EntityType type;
                try {
                    type = EntityType.valueOf(key.toUpperCase(Locale.ROOT));
                } catch (IllegalArgumentException e) {
                    log.warning("config.yml: spawners." + key + " geçerli bir EntityType değil, atlandı.");
                    continue;
                }
                ConfigurationSection s = sec.getConfigurationSection(key);
                if (s == null) {
                    continue;
                }
                double cost = s.getDouble("cost", -1);
                if (cost < 0) {
                    log.warning("config.yml: spawners." + key + ".cost eksik ya da negatif, atlandı.");
                    continue;
                }
                map.put(type, new SpawnerEntry(
                        type,
                        s.getString("display-name", key),
                        cost,
                        clamp(s.getDouble("chance", 0.0)),
                        s.contains("silk-bonus") ? s.getDouble("silk-bonus") : silkDefaultBonus));
            }
        }
        spawners = Collections.unmodifiableMap(map);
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
