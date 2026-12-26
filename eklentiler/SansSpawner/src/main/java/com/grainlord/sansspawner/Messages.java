package com.grainlord.sansspawner;

import net.kyori.adventure.audience.Audience;
import net.kyori.adventure.text.Component;
import net.kyori.adventure.text.minimessage.MiniMessage;
import net.kyori.adventure.text.minimessage.tag.resolver.Placeholder;
import net.kyori.adventure.text.minimessage.tag.resolver.TagResolver;
import org.bukkit.configuration.file.YamlConfiguration;
import org.bukkit.plugin.java.JavaPlugin;

import java.io.File;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/** messages.yml (MiniMessage). Eksik anahtarlar jar içindeki varsayılandan okunur. */
public final class Messages {

    private static final MiniMessage MM = MiniMessage.miniMessage();

    // Sadece sabit biçim etiketleri güvenli. Yer tutucular ve bilinmeyen etiketler her açılışta çözülür.
    private static final Pattern DYNAMIC_TAG = Pattern.compile(
            "<(?!/?(?:#[a-fA-F0-9]{6}|gray|dark_gray|white|b|gradient(?::#[a-fA-F0-9]{6}){0,2})>)");
    private final Map<String, Component> staticMenuText = new HashMap<>();

    private final YamlConfiguration yaml;
    private final Component prefix;
    /** <indent>: önek genişliğinde boşluk; iki satırlık mesajın ikinci satırını hizalar. */
    private final TagResolver indent;

    /** Mesaj anahtarı → ses olayı. Sonuç sesleri (başarı/başarısızlık) efektlerle ayrıca çalar. */
    private static final java.util.Map<String, String> MESSAGE_SOUNDS = java.util.Map.ofEntries(
            java.util.Map.entry("no-permission", "deny"), java.util.Map.entry("creative-denied", "deny"),
            java.util.Map.entry("unsupported-type", "deny"), java.util.Map.entry("gone", "deny"),
            java.util.Map.entry("too-far", "deny"), java.util.Map.entry("economy-missing", "deny"),
            java.util.Map.entry("balance-unavailable", "deny"), java.util.Map.entry("payment-unconfirmed", "warning"),
            java.util.Map.entry("economy-error", "deny"), java.util.Map.entry("no-money", "no-money"),
            java.util.Map.entry("egg-blocked", "deny"), java.util.Map.entry("not-owner", "deny"),
            java.util.Map.entry("cooldown", "cooldown"), java.util.Map.entry("confirm-expired", "cooldown"),
            java.util.Map.entry("busy", "warning"), java.util.Map.entry("break-blocked", "warning"),
            java.util.Map.entry("break-no-drop", "warning"), java.util.Map.entry("terms-changed", "warning"),
            java.util.Map.entry("failure-terms-changed", "warning"),
            java.util.Map.entry("cancelled", "menu-close"), java.util.Map.entry("silk-pickup", "pickup"),
            java.util.Map.entry("info.not-spawner", "deny"), java.util.Map.entry("info.world-disabled", "warning"),
            java.util.Map.entry("command.player-not-found", "deny"), java.util.Map.entry("command.invalid-mob", "deny"),
            java.util.Map.entry("command.invalid-amount", "deny"), java.util.Map.entry("command.players-only", "deny"),
            java.util.Map.entry("command.given", "pickup"), java.util.Map.entry("command.marked", "pickup"),
            java.util.Map.entry("command.unmarked", "pickup"), java.util.Map.entry("command.reloaded", "pickup"));

    private final Settings settings;

    public Messages(JavaPlugin plugin, Settings settings) {
        this.settings = settings;
        File file = new File(plugin.getDataFolder(), "messages.yml");
        if (!file.exists()) {
            plugin.saveResource("messages.yml", false);
        }
        yaml = YamlConfiguration.loadConfiguration(file);
        try (InputStream in = plugin.getResource("messages.yml")) {
            if (in != null) {
                yaml.setDefaults(YamlConfiguration.loadConfiguration(new InputStreamReader(in, StandardCharsets.UTF_8)));
            }
        } catch (Exception e) {
            plugin.getLogger().warning("messages.yml varsayılanları okunamadı: " + e.getMessage());
        }
        prefix = MM.deserialize(yaml.getString("prefix", ""));
        indent = TagResolver.resolver("indent",
                net.kyori.adventure.text.minimessage.tag.Tag.selfClosingInserting(Component.text(Pixels.spaces(Pixels.width(prefix)))));
    }

    public static MiniMessage mm() {
        return MM;
    }

    public String raw(String key) {
        // Açık bir varsayılan vermek, eski dosyalarda JAR içindeki metni devre dışı bırakır.
        String message = yaml.getString(key);
        return message != null ? message : "<red>" + key;
    }

    public Component get(String key, TagResolver... resolvers) {
        return MM.deserialize(raw(key), TagResolver.resolver(TagResolver.resolver(resolvers), indent));
    }

    /** Liste anahtarının ham (çözülmemiş) satırları. */
    public List<String> rawList(String key) {
        return yaml.getStringList(key);
    }

    /** Tek bir ham satırı bu dosyanın yer tutucularıyla (ve &lt;indent&gt; ile) çözer. */
    public Component parse(String raw, TagResolver... resolvers) {
        return MM.deserialize(raw, TagResolver.resolver(TagResolver.resolver(resolvers), indent));
    }

    /** Yalnızca menü dosyasındaki ham metinler için. Yeniden yüklemede Messages yenilenir. */
    public Component menuText(String raw, TagResolver resolver) {
        Component cached = staticMenuText.get(raw);
        if (cached != null) {
            return cached;
        }
        if (DYNAMIC_TAG.matcher(raw).find()) {
            return parse(raw, resolver);
        }
        Component text = MM.deserialize(raw);
        staticMenuText.put(raw, text);
        return text;
    }

    public List<Component> list(String key, TagResolver... resolvers) {
        TagResolver r = TagResolver.resolver(TagResolver.resolver(resolvers), indent);
        List<Component> out = new ArrayList<>();
        for (String line : yaml.getStringList(key)) {
            out.add(MM.deserialize(line, r));
        }
        return out;
    }

    /** Önekli sohbet mesajı. */
    public void send(Audience to, String key, TagResolver... resolvers) {
        sendPrefixed(to, key, get(key, resolvers));
    }

    /** Vault gerekçesi düz metindir. Satır düzenini yalnızca mesaj şablonu belirler. */
    void sendEconomyError(Audience to, String error) {
        String reason = error.replaceAll("(?U)\\s+", " ").strip();
        if (reason.isEmpty()) {
            reason = "bilinmeyen hata";
        }
        String template = raw("economy-error");
        if (".!?…".indexOf(reason.charAt(reason.length() - 1)) >= 0) {
            // Gerekçeyi koru, varsa renk kapanışlarından sonraki fazladan noktayı kaldır.
            template = template.replaceAll("(<error>(?:</[^>]+>)*)\\.(?=\\s|<|$)", "$1");
        }
        sendPrefixed(to, "economy-error", parse(template, Placeholder.unparsed("error", reason)));
    }

    private void sendPrefixed(Audience to, String key, Component message) {
        to.sendMessage(prefix.append(message));
        String event = MESSAGE_SOUNDS.get(key);
        if (event != null && to instanceof org.bukkit.entity.Player) {
            settings.sound(event).play(to);
        }
    }

    /** Önekli bileşen (sunucu geneli duyurular için). */
    public Component prefixed(String key, TagResolver... resolvers) {
        return prefix.append(get(key, resolvers));
    }

    /** Öneksiz sohbet satırı (bilgi blokları için). */
    public void line(Audience to, String key, TagResolver... resolvers) {
        to.sendMessage(get(key, resolvers));
    }

    public void actionBar(Audience to, String key, TagResolver... resolvers) {
        to.sendActionBar(get(key, resolvers));
    }
}
