package com.grainlord.sansspawner;

import net.kyori.adventure.audience.Audience;
import net.kyori.adventure.text.Component;
import net.kyori.adventure.text.minimessage.MiniMessage;
import net.kyori.adventure.text.minimessage.tag.resolver.TagResolver;
import org.bukkit.configuration.file.YamlConfiguration;
import org.bukkit.plugin.java.JavaPlugin;

import java.io.File;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

/** messages.yml (MiniMessage). Eksik anahtarlar jar içindeki varsayılandan okunur. */
public final class Messages {

    private static final MiniMessage MM = MiniMessage.miniMessage();

    private final YamlConfiguration yaml;
    private final Component prefix;

    public Messages(JavaPlugin plugin) {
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
    }

    public static MiniMessage mm() {
        return MM;
    }

    public String raw(String key) {
        return yaml.getString(key, "<red>" + key);
    }

    public Component get(String key, TagResolver... resolvers) {
        return MM.deserialize(raw(key), TagResolver.resolver(resolvers));
    }

    public List<Component> list(String key, TagResolver... resolvers) {
        TagResolver r = TagResolver.resolver(resolvers);
        List<Component> out = new ArrayList<>();
        for (String line : yaml.getStringList(key)) {
            out.add(MM.deserialize(line, r));
        }
        return out;
    }

    /** Önekli sohbet mesajı. */
    public void send(Audience to, String key, TagResolver... resolvers) {
        to.sendMessage(prefix.append(get(key, resolvers)));
    }

    /** Öneksiz sohbet satırı (bilgi blokları için). */
    public void line(Audience to, String key, TagResolver... resolvers) {
        to.sendMessage(get(key, resolvers));
    }

    public void actionBar(Audience to, String key, TagResolver... resolvers) {
        to.sendActionBar(get(key, resolvers));
    }
}
