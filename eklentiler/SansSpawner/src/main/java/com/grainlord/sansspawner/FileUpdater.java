package com.grainlord.sansspawner;

import org.bukkit.configuration.ConfigurationSection;
import org.bukkit.configuration.InvalidConfigurationException;
import org.bukkit.configuration.file.YamlConfiguration;
import org.bukkit.plugin.java.JavaPlugin;

import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.logging.Logger;

/**
 * Sunucudaki yapılandırma dosyalarını jar içindeki sürümle eşitler. Her dosyanın kökünde
 * {@code file-version: N} bulunur; yazılmamışsa 1 sayılır. Disk sürümü jar sürümünden eskiyse
 * dosya önce {@code <ad>.v<eski>.bak} olarak yedeklenir, sonra:
 * <ul>
 *   <li>config.yml: jar'daki yeni dosya (açıklamalarıyla) temel alınır, sunucunun bütün
 *       değerleri üzerine yazılır; yalnızca eksik ayarlar eklenmiş olur.</li>
 *   <li>spawners.yml: türlere ve fiyatlara dokunulmaz; jar'da da bulunan türlere sonradan
 *       gelen alanlar (broadcast-on-win) eklenir. Yeni tür eklenmez.</li>
 *   <li>messages.yml: metinler sürümle birlikte değiştiği için dosya yenisiyle değiştirilir;
 *       eski metinler yedekte kalır.</li>
 * </ul>
 * Sürüm aynıysa hiçbir şey yapılmaz. Disk sürümü daha yeniyse yalnızca uyarı yazılır.
 */
public final class FileUpdater {

    public static final String KEY = "file-version";

    /**
     * Sonradan eklenen zorunlu tür alanları. Yalnızca bunlar eklenir: isteğe bağlı alanlar
     * (ör. silk-bonus) yazılmadığında genel varsayılana uyduğu için eklenmez.
     */
    private static final java.util.Set<String> NEW_TYPE_FIELDS = java.util.Set.of("broadcast-on-win");

    private final JavaPlugin plugin;
    private final Logger log;

    public FileUpdater(JavaPlugin plugin) {
        this.plugin = plugin;
        this.log = plugin.getLogger();
    }

    /** config.yml, spawners.yml ya da messages.yml'i gerekiyorsa günceller. */
    public void update(String name) {
        switch (name) {
            case "config.yml" -> update(name, Mode.MERGE_VALUES);
            case "spawners.yml" -> update(name, Mode.ADD_FIELDS);
            case "messages.yml" -> update(name, Mode.REPLACE);
            default -> throw new IllegalArgumentException(name);
        }
    }

    private enum Mode { MERGE_VALUES, ADD_FIELDS, REPLACE }

    /** Dosyanın disktaki sürümü; dosya yoksa 0. */
    public int diskVersion(String name) {
        File file = new File(plugin.getDataFolder(), name);
        if (!file.exists()) {
            return 0;
        }
        return YamlConfiguration.loadConfiguration(file).getInt(KEY, 1);
    }

    /** Jar içindeki dosyanın sürümü. */
    public int jarVersion(String name) {
        YamlConfiguration jar = jarYaml(name);
        return jar == null ? 0 : jar.getInt(KEY, 1);
    }

    private void update(String name, Mode mode) {
        File file = new File(plugin.getDataFolder(), name);
        if (!file.exists()) {
            return;
        }
        YamlConfiguration jar = jarYaml(name);
        if (jar == null) {
            return;
        }
        YamlConfiguration disk = new YamlConfiguration();
        try {
            disk.load(file);
        } catch (IOException | InvalidConfigurationException e) {
            log.severe(name + " okunamadı, güncelleme atlandı: " + e.getMessage());
            return;
        }
        int have = disk.getInt(KEY, 1);
        int want = jar.getInt(KEY, 1);
        if (have == want) {
            return;
        }
        if (have > want) {
            log.warning(name + " sürümü (" + have + ") eklentinin bildiğinden (" + want
                    + ") yeni; dosyaya dokunulmadı. Eklentiyi güncellemeyi unutmayın.");
            return;
        }
        File backup = backup(file, have);
        if (backup == null) {
            return;
        }
        try {
            switch (mode) {
                case MERGE_VALUES -> {
                    int added = mergeValues(jar, disk);
                    jar.save(file);
                    log.warning(name + " " + have + " → " + want + " sürümüne güncellendi; değerleriniz korundu, "
                            + added + " yeni ayar eklendi. Yedek: " + backup.getName());
                }
                case ADD_FIELDS -> {
                    int added = addFields(jar, disk);
                    disk.set(KEY, want);
                    disk.setComments(KEY, List.of("Dosya sürümü: eklenti güncellerken kullanır, elle değiştirmeyin."));
                    disk.save(file);
                    log.warning(name + " " + have + " → " + want + " sürümüne güncellendi; türler ve fiyatlar korundu, "
                            + added + " eksik alan eklendi. Yedek: " + backup.getName());
                }
                case REPLACE -> {
                    try (InputStream in = plugin.getResource(name)) {
                        if (in == null) {
                            return;
                        }
                        Files.copy(in, file.toPath(), StandardCopyOption.REPLACE_EXISTING);
                    }
                    log.warning(name + " " + have + " → " + want + " sürümüne güncellendi; yeni metinler yazıldı. "
                            + "Kendi düzenlemeleriniz yedekte: " + backup.getName());
                }
            }
        } catch (IOException e) {
            log.severe(name + " güncellenemedi (yedek duruyor: " + backup.getName() + "): " + e.getMessage());
        }
    }

    /** Disktaki yaprak değerleri jar dosyasına yazar; jar'da olup diskte olmayan anahtar sayısını döner. */
    private static int mergeValues(YamlConfiguration jar, YamlConfiguration disk) {
        int before = 0;
        for (String k : jar.getKeys(true)) {
            if (!jar.isConfigurationSection(k) && !disk.contains(k) && !KEY.equals(k)) {
                before++;
            }
        }
        for (String k : disk.getKeys(true)) {
            if (KEY.equals(k) || disk.isConfigurationSection(k)) {
                continue;
            }
            // Jar'da bölüm olan yere disktan düz değer yazmak bölümü silerdi; atla.
            if (jar.isConfigurationSection(k)) {
                continue;
            }
            jar.set(k, disk.get(k));
        }
        return before;
    }

    /** Diskte de jar'da da bulunan her türe jar'daki eksik alanları ekler. */
    private static int addFields(YamlConfiguration jar, YamlConfiguration disk) {
        int added = 0;
        for (String type : disk.getKeys(false)) {
            ConfigurationSection mine = disk.getConfigurationSection(type);
            ConfigurationSection def = jar.getConfigurationSection(type);
            if (mine == null || def == null) {
                continue;
            }
            Map<String, Object> missing = new LinkedHashMap<>();
            for (String f : def.getKeys(false)) {
                if (NEW_TYPE_FIELDS.contains(f) && !mine.contains(f)) {
                    missing.put(f, def.get(f));
                }
            }
            for (Map.Entry<String, Object> e : missing.entrySet()) {
                mine.set(e.getKey(), e.getValue());
                added++;
            }
        }
        return added;
    }

    private File backup(File file, int version) {
        File dir = file.getParentFile();
        File target = new File(dir, file.getName() + ".v" + version + ".bak");
        for (int i = 2; target.exists(); i++) {
            target = new File(dir, file.getName() + ".v" + version + "-" + i + ".bak");
        }
        try {
            Files.copy(file.toPath(), target.toPath());
            return target;
        } catch (IOException e) {
            log.severe(file.getName() + " yedeklenemedi, güncelleme atlandı: " + e.getMessage());
            return null;
        }
    }

    private YamlConfiguration jarYaml(String name) {
        try (InputStream in = plugin.getResource(name)) {
            if (in == null) {
                return null;
            }
            YamlConfiguration y = new YamlConfiguration();
            y.load(new InputStreamReader(in, StandardCharsets.UTF_8));
            return y;
        } catch (IOException | InvalidConfigurationException e) {
            log.severe(name + " (jar) okunamadı: " + e.getMessage());
            return null;
        }
    }
}
