package com.grainlord.sansspawner;

import me.clip.placeholderapi.expansion.PlaceholderExpansion;
import org.bukkit.OfflinePlayer;
import org.bukkit.entity.EntityType;

import java.util.Locale;

/**
 * PlaceholderAPI yer tutucuları (yalnızca PlaceholderAPI kuruluysa yüklenir).
 * <pre>
 * %sansspawner_attempts%        oyuncunun deneme sayısı
 * %sansspawner_successes%       oyuncunun başarılı denemeleri
 * %sansspawner_rate%            oyuncunun başarı oranı (62,5)
 * %sansspawner_spent%           oyuncunun harcadığı akçe (5.000)
 * %sansspawner_spent_raw%       aynı, biçimsiz (5000.00)
 * %sansspawner_server_attempts% %sansspawner_server_successes% %sansspawner_server_spent% %sansspawner_server_spent_raw%
 * %sansspawner_cost_ZOMBIE%     türün bedeli (5.000)   %sansspawner_chance_ZOMBIE%  türün temel şansı (65)
 * </pre>
 */
public final class PapiExpansion extends PlaceholderExpansion {

    private final SansSpawnerPlugin plugin;

    public PapiExpansion(SansSpawnerPlugin plugin) {
        this.plugin = plugin;
    }

    @Override
    public String getIdentifier() {
        return "sansspawner";
    }

    @Override
    public String getAuthor() {
        return "GRAINLORD";
    }

    @Override
    public String getVersion() {
        return plugin.getPluginMeta().getVersion();
    }

    @Override
    public boolean persist() {
        return true;
    }

    @Override
    public String onRequest(OfflinePlayer player, String params) {
        String p = params.toLowerCase(Locale.ROOT);
        Stats stats = plugin.stats();
        if (p.startsWith("server_")) {
            return counter(stats.total(), p.substring("server_".length()));
        }
        if (p.startsWith("cost_") || p.startsWith("chance_")) {
            String type = params.substring(params.indexOf('_') + 1).toUpperCase(Locale.ROOT);
            try {
                SpawnerEntry e = plugin.settings().spawners.get(EntityType.valueOf(type));
                if (e == null) {
                    return "";
                }
                return p.startsWith("cost_") ? Format.number(e.cost()) : Format.percent(e.chance());
            } catch (IllegalArgumentException ex) {
                return "";
            }
        }
        if (player == null) {
            return "";
        }
        return counter(stats.player(player.getUniqueId()), p);
    }

    private static String counter(Stats.Counter c, String field) {
        return switch (field) {
            case "attempts" -> Long.toString(c.attempts);
            case "successes" -> Long.toString(c.successes);
            case "rate" -> Format.percent(c.successRate());
            case "spent" -> Format.number(c.spent);
            case "spent_raw" -> String.format(Locale.ROOT, "%.2f", c.spent);
            default -> null;
        };
    }
}
