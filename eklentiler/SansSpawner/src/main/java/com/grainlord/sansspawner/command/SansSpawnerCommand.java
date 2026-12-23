package com.grainlord.sansspawner.command;

import com.grainlord.sansspawner.Format;
import com.grainlord.sansspawner.Keys;
import com.grainlord.sansspawner.Messages;
import com.grainlord.sansspawner.Quote;
import com.grainlord.sansspawner.SansSpawnerPlugin;
import com.grainlord.sansspawner.SpawnerEntry;
import com.grainlord.sansspawner.SpawnerService;
import com.grainlord.sansspawner.Stats;
import io.papermc.paper.command.brigadier.BasicCommand;
import io.papermc.paper.command.brigadier.CommandSourceStack;
import net.kyori.adventure.text.minimessage.tag.resolver.Placeholder;
import net.kyori.adventure.text.minimessage.tag.resolver.TagResolver;
import org.bukkit.Bukkit;
import org.bukkit.OfflinePlayer;
import org.bukkit.block.Block;
import org.bukkit.block.CreatureSpawner;
import org.bukkit.command.CommandSender;
import org.bukkit.entity.EntityType;
import org.bukkit.entity.Player;
import org.bukkit.persistence.PersistentDataType;

import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

/**
 * /sansspawner reload
 * /sansspawner version         eklenti ve dosya sürümleri, tür sayısı, ekonomi
 * /sansspawner announce [win|rare|fail] [mob]   duyuru önizlemesi: yalnızca komutu yazan görür
 * /sansspawner give &lt;oyuncu&gt; &lt;mob&gt; [adet]
 * /sansspawner info
 * /sansspawner stats [oyuncu]
 * /sansspawner mark [oyuncu]   bakılan spawner'ı oyuncu spawner'ı yapar (eklentiden önce konanlar için)
 * /sansspawner unmark          bakılan spawner'ı doğal yapar
 */
public final class SansSpawnerCommand implements BasicCommand {

    private final SansSpawnerPlugin plugin;

    public SansSpawnerCommand(SansSpawnerPlugin plugin) {
        this.plugin = plugin;
    }

    private Messages m() {
        return plugin.messages();
    }

    @Override
    public String permission() {
        return SpawnerService.PERM_USE;
    }

    @Override
    public void execute(CommandSourceStack source, String[] args) {
        CommandSender sender = source.getSender();
        if (args.length == 0) {
            m().send(sender, "command.usage");
            return;
        }
        switch (args[0].toLowerCase(Locale.ROOT)) {
            case "reload" -> {
                if (!admin(sender)) {
                    return;
                }
                plugin.reload();
                m().send(sender, "command.reloaded");
            }
            case "version" -> version(sender);
            case "announce" -> announce(sender, args);
            case "give" -> give(sender, args);
            case "info" -> info(sender);
            case "stats" -> stats(sender, args);
            case "mark" -> mark(sender, args, true);
            case "unmark" -> mark(sender, args, false);
            default -> m().send(sender, "command.usage");
        }
    }

    private boolean admin(CommandSender sender) {
        if (sender.hasPermission(SpawnerService.PERM_ADMIN)) {
            return true;
        }
        m().send(sender, "no-permission");
        return false;
    }

    private void give(CommandSender sender, String[] args) {
        if (!admin(sender)) {
            return;
        }
        if (args.length < 3) {
            m().send(sender, "command.give-usage");
            return;
        }
        Player target = Bukkit.getPlayerExact(args[1]);
        if (target == null) {
            m().send(sender, "command.player-not-found", Placeholder.unparsed("player", args[1]));
            return;
        }
        EntityType type = parseMob(args[2]);
        if (type == null) {
            m().send(sender, "command.invalid-mob", Placeholder.unparsed("mob", args[2]));
            return;
        }
        int amount = 1;
        if (args.length >= 4) {
            try {
                amount = Integer.parseInt(args[3]);
            } catch (NumberFormatException e) {
                amount = -1;
            }
            if (amount < 1 || amount > 64) {
                m().send(sender, "command.invalid-amount");
                return;
            }
        }
        SpawnerService.give(target, plugin.service().createItem(type, amount));
        m().send(sender, "command.given",
                Placeholder.unparsed("player", target.getName()),
                Placeholder.unparsed("amount", Integer.toString(amount)),
                Placeholder.parsed("mob", plugin.service().displayName(type)));
    }

    private static EntityType parseMob(String raw) {
        try {
            EntityType t = EntityType.valueOf(raw.toUpperCase(Locale.ROOT));
            return t.isSpawnable() && t.isAlive() ? t : null;
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private void version(CommandSender sender) {
        if (!admin(sender)) {
            return;
        }
        com.grainlord.sansspawner.FileUpdater u = new com.grainlord.sansspawner.FileUpdater(plugin);
        m().line(sender, "version.header");
        m().line(sender, "version.plugin", Placeholder.unparsed("version", plugin.getPluginMeta().getVersion()));
        m().line(sender, "version.files",
                Placeholder.unparsed("config", fileVersion(u, "config.yml")),
                Placeholder.unparsed("spawners", fileVersion(u, "spawners.yml")),
                Placeholder.unparsed("messages", fileVersion(u, "messages.yml")));
        m().line(sender, "version.types", Placeholder.unparsed("count", Integer.toString(plugin.settings().spawners.size())));
        var eco = plugin.service().economy();
        if (eco == null) {
            m().line(sender, "version.economy-missing");
        } else {
            m().line(sender, "version.economy", Placeholder.unparsed("economy", eco.getName()));
        }
    }

    private void announce(CommandSender sender, String[] args) {
        if (!admin(sender)) {
            return;
        }
        if (!(sender instanceof Player p)) {
            m().send(sender, "command.players-only");
            return;
        }
        com.grainlord.sansspawner.WinAnnouncer.Kind kind = com.grainlord.sansspawner.WinAnnouncer.Kind.WIN;
        if (args.length >= 2) {
            try {
                kind = com.grainlord.sansspawner.WinAnnouncer.Kind.valueOf(args[1].toUpperCase(Locale.ROOT));
            } catch (IllegalArgumentException e) {
                m().send(sender, "command.announce-usage");
                return;
            }
        }
        SpawnerEntry entry = null;
        if (args.length >= 3) {
            EntityType type = parseMob(args[2]);
            entry = type == null ? null : plugin.settings().spawners.get(type);
            if (entry == null) {
                m().send(sender, "command.invalid-mob", Placeholder.unparsed("mob", args[2]));
                return;
            }
        }
        if (entry == null) {
            entry = plugin.settings().spawners.getOrDefault(EntityType.BLAZE,
                    plugin.settings().spawners.values().stream().findFirst().orElse(null));
        }
        if (entry == null) {
            m().send(sender, "unsupported-type", Placeholder.unparsed("type", "—"));
            return;
        }
        double chance = switch (kind) {
            case RARE -> Math.min(entry.chance(), Math.max(1, plugin.settings().rareMaxChance / 5));
            default -> entry.chance();
        };
        plugin.announcer().preview(p, kind,
                new Quote(entry, entry.cost(), entry.chance(), 0, 0, chance, false,
                        plugin.settings().failMode, plugin.settings().cooldownSeconds));
    }

    private static String fileVersion(com.grainlord.sansspawner.FileUpdater u, String name) {
        int disk = u.diskVersion(name);
        int jar = u.jarVersion(name);
        return disk == jar ? "v" + disk : "v" + disk + " (jar v" + jar + ")";
    }

    private void info(CommandSender sender) {
        if (!(sender instanceof Player p)) {
            m().send(sender, "command.players-only");
            return;
        }
        Block block = p.getTargetBlockExact(6);
        CreatureSpawner cs = SpawnerService.spawnerState(block);
        if (cs == null) {
            m().send(p, "info.not-spawner");
            return;
        }
        m().line(p, "info.header");
        if (!plugin.service().worldEnabled(block.getWorld())) {
            m().line(p, "info.world-disabled");
        }
        EntityType type = cs.getSpawnedType();
        String typeName = type == null ? "BOŞ" : type.name();
        String mob = type == null ? "—" : plugin.service().displayName(type);
        if (SpawnerService.isNatural(cs)) {
            m().line(p, "info.natural");
        } else {
            String owner = cs.getPersistentDataContainer().get(Keys.OWNER, PersistentDataType.STRING);
            m().line(p, "info.player-placed", Placeholder.unparsed("owner", ownerName(owner)));
            UUID id = SpawnerService.identity(cs.getPersistentDataContainer().get(Keys.SPAWNER_ID, PersistentDataType.STRING));
            if (id != null) {
                m().line(p, "info.identity", Placeholder.unparsed("id", id.toString()));
            }
        }
        m().line(p, "info.type", Placeholder.parsed("mob", mob), Placeholder.unparsed("type", typeName));
        SpawnerEntry entry = type == null ? null : plugin.settings().spawners.get(type);
        if (SpawnerService.isNatural(cs) && entry != null) {
            Quote q = plugin.service().quote(p, entry);
            m().line(p, "info.cost", Placeholder.unparsed("cost", Format.money(q.cost(), plugin.settings())));
            m().line(p, "info.chance", Placeholder.unparsed("chance", Format.percent(q.chance())));
            long cd = plugin.service().cooldownRemainingSeconds(cs);
            if (cd > 0) {
                m().line(p, "info.cooldown", Placeholder.unparsed("time", Format.duration(cd)));
            }
        }
    }

    private void mark(CommandSender sender, String[] args, boolean playerPlaced) {
        if (!admin(sender)) {
            return;
        }
        if (!(sender instanceof Player p)) {
            m().send(sender, "command.players-only");
            return;
        }
        Block block = p.getTargetBlockExact(6);
        CreatureSpawner cs = SpawnerService.spawnerState(block);
        if (cs == null) {
            m().send(p, "info.not-spawner");
            return;
        }
        if (!playerPlaced) {
            SpawnerService.markNatural(cs);
            m().send(p, "command.unmarked");
            return;
        }
        OfflinePlayer owner = p;
        if (args.length >= 2) {
            owner = Bukkit.getOfflinePlayerIfCached(args[1]);
            if (owner == null) {
                m().send(p, "command.player-not-found", Placeholder.unparsed("player", args[1]));
                return;
            }
        }
        SpawnerService.markPlayerPlaced(cs, owner.getUniqueId(), null);
        m().send(p, "command.marked", Placeholder.unparsed("player", owner.getName() == null ? args[1] : owner.getName()));
    }

    private void stats(CommandSender sender, String[] args) {
        if (!admin(sender)) {
            return;
        }
        Stats st = plugin.stats();
        if (args.length >= 2) {
            OfflinePlayer target = Bukkit.getOfflinePlayerIfCached(args[1]);
            if (target == null) {
                m().send(sender, "command.player-not-found", Placeholder.unparsed("player", args[1]));
                return;
            }
            Stats.Counter c = st.player(target.getUniqueId());
            m().line(sender, "stats.header");
            m().line(sender, "stats.player-line", counter(c), Placeholder.unparsed("player", target.getName() == null ? args[1] : target.getName()));
            return;
        }
        Stats.Counter total = st.total();
        if (total.attempts == 0) {
            m().send(sender, "stats.empty");
            return;
        }
        m().line(sender, "stats.header");
        st.types().entrySet().stream()
                .sorted((a, b) -> Double.compare(b.getValue().spent, a.getValue().spent))
                .forEach(e -> m().line(sender, "stats.type-line", counter(e.getValue()),
                        Placeholder.parsed("mob", plugin.service().displayName(e.getKey()))));
        m().line(sender, "stats.total-line", counter(total));
    }

    private TagResolver counter(Stats.Counter c) {
        return TagResolver.resolver(
                Placeholder.unparsed("attempts", Format.number(c.attempts)),
                Placeholder.unparsed("successes", Format.number(c.successes)),
                Placeholder.unparsed("rate", Format.percent(c.successRate())),
                Placeholder.unparsed("spent", Format.money(c.spent, plugin.settings())));
    }

    private static String ownerName(String uuid) {
        if (uuid == null) {
            return "?";
        }
        try {
            OfflinePlayer op = Bukkit.getOfflinePlayer(UUID.fromString(uuid));
            return op.getName() != null ? op.getName() : uuid;
        } catch (IllegalArgumentException e) {
            return uuid;
        }
    }

    @Override
    public Collection<String> suggest(CommandSourceStack source, String[] args) {
        CommandSender sender = source.getSender();
        boolean admin = sender.hasPermission(SpawnerService.PERM_ADMIN);
        List<String> out = new ArrayList<>();
        if (args.length <= 1) {
            String pre = args.length == 0 ? "" : args[0].toLowerCase(Locale.ROOT);
            List<String> subs = admin ? List.of("reload", "version", "announce", "give", "info", "stats", "mark", "unmark") : List.of("info");
            for (String s : subs) {
                if (s.startsWith(pre)) {
                    out.add(s);
                }
            }
            return out;
        }
        String pre = args[args.length - 1].toLowerCase(Locale.ROOT);
        if (admin && (args[0].equalsIgnoreCase("stats") || args[0].equalsIgnoreCase("mark")) && args.length == 2) {
            for (Player p : Bukkit.getOnlinePlayers()) {
                if (p.getName().toLowerCase(Locale.ROOT).startsWith(pre)) {
                    out.add(p.getName());
                }
            }
            return out;
        }
        if (admin && args[0].equalsIgnoreCase("announce")) {
            if (args.length == 2) {
                for (String k : List.of("win", "rare", "fail")) {
                    if (k.startsWith(pre)) {
                        out.add(k);
                    }
                }
            } else if (args.length == 3) {
                for (EntityType t : plugin.settings().spawners.keySet()) {
                    if (t.name().toLowerCase(Locale.ROOT).startsWith(pre)) {
                        out.add(t.name());
                    }
                }
            }
            return out;
        }
        if (!admin || !args[0].equalsIgnoreCase("give")) {
            return out;
        }
        if (args.length == 2) {
            for (Player p : Bukkit.getOnlinePlayers()) {
                if (p.getName().toLowerCase(Locale.ROOT).startsWith(pre)) {
                    out.add(p.getName());
                }
            }
        } else if (args.length == 3) {
            for (EntityType t : plugin.settings().spawners.keySet()) {
                if (t.name().toLowerCase(Locale.ROOT).startsWith(pre)) {
                    out.add(t.name());
                }
            }
        } else if (args.length == 4) {
            out.addAll(List.of("1", "16", "64"));
        }
        return out;
    }
}
