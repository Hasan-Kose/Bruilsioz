package com.grainlord.sansspawner;

import com.grainlord.sansspawner.menu.ConfirmMenu;
import com.sk89q.worldguard.bukkit.WorldGuardPlugin;
import net.kyori.adventure.text.Component;
import net.kyori.adventure.text.minimessage.tag.resolver.Placeholder;
import net.kyori.adventure.text.minimessage.tag.resolver.TagResolver;
import net.milkbowl.vault.economy.Economy;
import net.milkbowl.vault.economy.EconomyResponse;
import org.bukkit.GameMode;
import org.bukkit.Location;
import org.bukkit.Material;
import org.bukkit.Particle;
import org.bukkit.World;
import org.bukkit.block.Block;
import org.bukkit.block.BlockState;
import org.bukkit.block.CreatureSpawner;
import org.bukkit.enchantments.Enchantment;
import org.bukkit.entity.EntityType;
import org.bukkit.entity.Item;
import org.bukkit.entity.Player;
import org.bukkit.inventory.ItemStack;
import org.bukkit.inventory.meta.BlockStateMeta;
import org.bukkit.permissions.PermissionAttachmentInfo;
import org.bukkit.persistence.PersistentDataContainer;
import org.bukkit.persistence.PersistentDataType;
import org.bukkit.plugin.RegisteredServiceProvider;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.OptionalDouble;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;

/**
 * Şans mekaniğinin tamamı. Bütün yöntemler ana iş parçacığında çağrılır.
 */
public final class SpawnerService {

    public static final String PERM_USE = "sansspawner.use";
    public static final String PERM_BYPASS = "sansspawner.bypass";
    public static final String PERM_ADMIN = "sansspawner.admin";
    private static final String PERM_BONUS_PREFIX = "sansspawner.bonus.";

    private final SansSpawnerPlugin plugin;
    private final ConsumptionGuard consumption;
    /** İşlem süresince kilitli spawner koordinatları (aynı blokta çift işlem / dupe önlemi). */
    private final Set<BlockKey> locks = new HashSet<>();
    /** CLICK_TWICE modunda bekleyen onaylar. */
    private final Map<UUID, Pending> pending = new HashMap<>();

    /** Yalnızca açık ve henüz geçersiz kılınmamış menüler. */
    private final Map<UUID, ConfirmMenu> activeMenus = new HashMap<>();

    private record Pending(BlockKey key, long expiresAt, Quote shown) {
    }

    public SpawnerService(SansSpawnerPlugin plugin) {
        this.plugin = plugin;
        consumption = new ConsumptionGuard(plugin.getDataFolder().toPath(), plugin.getLogger());
    }

    private Settings s() {
        return plugin.settings();
    }

    private Messages m() {
        return plugin.messages();
    }

    // ───────────────────────────── Sınıflandırma ─────────────────────────────

    public boolean worldEnabled(World world) {
        return s().enabledWorlds.contains(world.getName());
    }

    public static CreatureSpawner spawnerState(Block block) {
        if (block == null || block.getType() != Material.SPAWNER) {
            return null;
        }
        BlockState st = block.getState(false);
        return st instanceof CreatureSpawner cs ? cs : null;
    }

    /** {@code sansspawner:player_placed} yoksa spawner doğaldır. */
    public static boolean isNatural(CreatureSpawner cs) {
        return !cs.getPersistentDataContainer().has(Keys.PLAYER_PLACED, PersistentDataType.BYTE);
    }

    public boolean isManagedNatural(Block block) {
        CreatureSpawner cs = spawnerState(block);
        return cs != null && worldEnabled(block.getWorld()) && isNatural(cs);
    }

    public long cooldownRemainingSeconds(CreatureSpawner cs) {
        Long until = cs.getPersistentDataContainer().get(Keys.COOLDOWN_UNTIL, PersistentDataType.LONG);
        if (until == null) {
            return 0;
        }
        long left = until - System.currentTimeMillis();
        return left <= 0 ? 0 : (left + 999) / 1000;
    }

    // ───────────────────────────── Fiyat ve şans ─────────────────────────────

    public Quote quote(Player p, SpawnerEntry entry) {
        boolean bypass = p.hasPermission(PERM_BYPASS);
        double silk = 0;
        if (s().silkBonusEnabled && hasSilkPickaxe(p)) {
            silk = entry.silkBonus();
        }
        double rank = s().rankBonusEnabled ? rankBonus(p) : 0;
        double total = Math.min(s().maxTotalChance, entry.chance() + silk + rank);
        total = Math.max(0, total);
        if (bypass) {
            return new Quote(entry, 0, entry.chance(), silk, rank, 100.0, true, s().failMode, s().cooldownSeconds);
        }
        double cost = Math.round(entry.cost() * costMultiplier(p) * 100.0) / 100.0;
        return new Quote(entry, cost, entry.chance(), silk, rank, total, false, s().failMode, s().cooldownSeconds);
    }

    /** cost-multipliers içinde oyuncunun sahip olduğu izinlerin en yüksek çarpanı; yoksa 1. */
    public double costMultiplier(Player p) {
        double best = -1;
        for (Map.Entry<String, Double> e : s().costMultipliers.entrySet()) {
            if (e.getValue() > best && p.hasPermission(e.getKey())) {
                best = e.getValue();
            }
        }
        return best < 0 ? 1.0 : best;
    }

    private final Map<UUID, Long> lastHint = new HashMap<>();

    /** Shift'siz sağ tıklayana aksiyon çubuğunda ipucu (3 sn'de bir). */
    public void hint(Player p, Block block) {
        if (!s().hintOnRightClick || !p.hasPermission(PERM_USE)) {
            return;
        }
        long now = System.currentTimeMillis();
        Long last = lastHint.get(p.getUniqueId());
        if (last != null && now - last < 3000) {
            return;
        }
        lastHint.put(p.getUniqueId(), now);
        CreatureSpawner cs = spawnerState(block);
        EntityType type = cs == null ? null : cs.getSpawnedType();
        SpawnerEntry entry = type == null ? null : s().spawners.get(type);
        if (entry == null) {
            return;
        }
        Quote q = quote(p, entry);
        m().actionBar(p, "hint-actionbar", resolvers(p, q));
        s().sound("hint").play(p);
    }

    public static boolean hasSilkPickaxe(Player p) {
        ItemStack tool = p.getInventory().getItemInMainHand();
        return tool.getType().name().endsWith("_PICKAXE") && tool.containsEnchantment(Enchantment.SILK_TOUCH);
    }

    /** {@code sansspawner.bonus.<değer>} yetkilerinin en yükseği. */
    public static double rankBonus(Player p) {
        double best = 0;
        for (PermissionAttachmentInfo info : p.getEffectivePermissions()) {
            if (!info.getValue()) {
                continue;
            }
            String perm = info.getPermission().toLowerCase(Locale.ROOT);
            if (!perm.startsWith(PERM_BONUS_PREFIX)) {
                continue;
            }
            try {
                double v = Double.parseDouble(perm.substring(PERM_BONUS_PREFIX.length()).replace(',', '.'));
                if (v > best && Double.isFinite(v)) {
                    best = v;
                }
            } catch (NumberFormatException ignored) {
                // sansspawner.bonus.* gibi sayısal olmayan düğümler yok sayılır
            }
        }
        return Math.min(best, 100.0);
    }

    // ───────────────────────────── Ön kontrol ─────────────────────────────

    /**
     * Oyuncunun bu doğal spawner'da şans deneyip deneyemeyeceğini denetler.
     * Uygun değilse oyuncuya nedenini söyler ve null döner.
     */
    public Quote precheck(Player p, Block block) {
        CreatureSpawner cs = spawnerState(block);
        if (cs == null || !isNatural(cs) || !worldEnabled(block.getWorld())) {
            m().send(p, "gone");
            return null;
        }
        if (!p.hasPermission(PERM_USE)) {
            m().send(p, "no-permission");
            return null;
        }
        if (p.getGameMode() == GameMode.CREATIVE && !s().allowCreative) {
            m().send(p, "creative-denied");
            return null;
        }
        EntityType type = cs.getSpawnedType();
        SpawnerEntry entry = type == null ? null : s().spawners.get(type);
        if (entry == null) {
            // Oyuncunun dilinde mob adı (ör. "Creeper"); boş spawner için "Boş".
            m().send(p, "unsupported-type", type == null
                    ? Placeholder.unparsed("type", "Boş")
                    : Placeholder.parsed("type", "<lang:" + type.translationKey() + ">"));
            return null;
        }
        long cd = cooldownRemainingSeconds(cs);
        if (cd > 0) {
            m().send(p, "cooldown", Placeholder.unparsed("time", Format.duration(cd)));
            return null;
        }
        if (locks.contains(BlockKey.of(block))) {
            m().send(p, "busy");
            return null;
        }
        return quote(p, entry);
    }

    // ───────────────────────────── Akış ─────────────────────────────

    /** Shift + Sağ Tık (ya da kırma denemesi) ile başlar: onay menüsü veya çift tık onayı. */
    public void begin(Player p, Block block) {
        Quote q = precheck(p, block);
        if (q == null) {
            // Reddedilen ikinci tık, koşullar düzelince yeniden ödeme başlatmasın.
            cancelPending(p, block);
            return;
        }
        BlockKey key = BlockKey.of(block);
        if (s().confirmMode == Settings.ConfirmMode.GUI) {
            ConfirmMenu.open(plugin, p, key, q);
            s().sound("menu-open").play(p);
            return;
        }
        long now = System.currentTimeMillis();
        Pending pen = pending.get(p.getUniqueId());
        if (pen != null && pen.key().equals(key) && pen.expiresAt() >= now) {
            pending.remove(p.getUniqueId());
            execute(p, key, pen.shown());
            return;
        }
        pending.put(p.getUniqueId(), new Pending(key, now + s().confirmSeconds * 1000L, q));
        m().actionBar(p, "confirm-actionbar", resolvers(p, q, Placeholder.unparsed("seconds", Integer.toString(s().confirmSeconds))));
        s().sound("confirm-prompt").play(p);
    }

    // Menü açıldıktan sonra üyelik veya bölge kuralları değişebilir.
    // WorldGuard yoksa isteğe bağlı API sınıflarını yükleme.
    private boolean regionAllows(Player player, Block block) {
        var guard = plugin.getServer().getPluginManager().getPlugin("WorldGuard");
        if (guard == null) {
            return true;
        }
        if (!guard.isEnabled()) {
            return false;
        }
        try {
            var query = WorldGuardPlugin.inst().createProtectionQuery();
            return query.testBlockInteract(player, block) && query.testBlockBreak(player, block);
        } catch (LinkageError | RuntimeException ex) {
            plugin.getLogger().warning("WorldGuard izni doğrulanamadı, işlem durduruldu: " + ex);
            return false;
        }
    }

    /** Yalnızca bu oyuncunun aynı blok için bekleyen sağ tık onayını iptal eder. */
    public void cancelPending(Player player, Block block) {
        UUID id = player.getUniqueId();
        Pending pen = pending.get(id);
        if (pen != null && pen.key().equals(BlockKey.of(block))) {
            pending.remove(id);
        }
    }

    /** Aynı konuma yeni bir spawner gelirse eski teklifler ödeme başlatmasın. */
    public void invalidateConfirmations(BlockKey key) {
        pending.values().removeIf(offer -> offer.key().equals(key));
        activeMenus.values().removeIf(menu -> menu.key().equals(key));
    }

    /** Yalnızca onay yöntemi değişen teklifleri iptal et. */
    void onSettingsReloaded(Settings previous) {
        Settings current = s();
        boolean modeChanged = previous.confirmMode != current.confirmMode;
        if (modeChanged || previous.confirmSeconds != current.confirmSeconds
                || previous.requireShift != current.requireShift) {
            pending.clear();
        }
        if (modeChanged) {
            // Pencere kapanınca MenuListener aynı haritadan kayıt siler.
            List<ConfirmMenu> menus = List.copyOf(activeMenus.values());
            activeMenus.clear();
            for (ConfirmMenu menu : menus) {
                menu.getInventory().close();
            }
        }
    }

    public void registerMenu(UUID player, ConfirmMenu menu) {
        activeMenus.put(player, menu);
    }

    /** Geçerli menüyü yalnızca bir kez teslim alır. Eski pencere yeni menüyü silemez. */
    public boolean releaseMenu(UUID player, ConfirmMenu menu) {
        return activeMenus.remove(player, menu);
    }

    public void clearConfirmations(UUID player) {
        activeMenus.remove(player);
        pending.remove(player);
    }

    public void forget(UUID player) {
        clearConfirmations(player);
        lastHint.remove(player);
    }

    /**
     * Onaydan sonra asıl işlem. Blok yeniden doğrulanır, kilitlenir, para atomik olarak çekilir;
     * çekim başarısızsa hiçbir şey verilmez. Oyuncuya gösterilen teklif ({@code shown}) ile şimdiki
     * teklif karşılaştırılır. Bedel artmış, şans düşmüş veya başarısızlık koşulları ağırlaşmışsa
     * ödeme alınmaz ve oyuncudan yeniden denemesi istenir.
     */
    public void execute(Player p, BlockKey key, Quote shown) {
        EntityType expectedType = shown.entry().type();
        Block block = key.block();
        if (block == null) {
            m().send(p, "gone");
            return;
        }
        // Blok türünü okumak boşaltılmış bölgeyi yükleyebilir. Önce mesafeyi denetle.
        Location center = block.getLocation().toCenterLocation();
        if (!p.getWorld().equals(block.getWorld())
                || p.getLocation().distanceSquared(center) > s().maxDistance * s().maxDistance) {
            m().send(p, "too-far");
            return;
        }
        CreatureSpawner cs = spawnerState(block);
        if (cs == null || !isNatural(cs) || cs.getSpawnedType() != expectedType) {
            m().send(p, "gone");
            return;
        }
        Quote q = precheck(p, block);
        if (q == null) {
            return;
        }
        if (q.cost() > shown.cost() + 0.001 || q.chance() < shown.chance() - 0.001) {
            m().send(p, "terms-changed");
            return;
        }
        if (q.hasWorseFailureThan(shown)) {
            m().send(p, "failure-terms-changed");
            return;
        }
        if (!regionAllows(p, block)) {
            m().send(p, "no-permission");
            return;
        }
        if (!locks.add(key)) {
            m().send(p, "busy");
            return;
        }
        try {
            boolean paid = !q.bypass() && q.cost() > 0;
            Economy provider = paid ? checkBalance(p, key, q) : null;
            if (paid && provider == null) return;

            ConsumptionGuard.Ticket ticket;
            try {
                ticket = consumption.reserve(block, key);
            } catch (java.io.IOException | SecurityException ex) {
                plugin.getLogger().warning("Spawner işlemi durduruldu: " + key + " (" + ex + ")");
                m().send(p, "consumption-conflict");
                return;
            }
            if (paid && !charge(p, key, q, provider)) {
                consumption.cancel(ticket);
                return;
            }

            // 2) Zar
            double roll = ThreadLocalRandom.current().nextDouble(100.0);
            boolean win = q.bypass() || roll < q.chance();

            if (win || q.failMode() == FailMode.DESTROY) {
                block.setType(Material.AIR);
                consumption.consumed(ticket, block, key);
                invalidateConfirmations(key);
            } else {
                consumption.cancel(ticket);
            }

            if (win) {
                UUID id = ticket.token();
                ItemStack reward = createItem(q.entry().type(), 1);
                identify(reward, id);
                boolean dropped = give(p, reward);
                recordIdentity(id, q.bypass() ? "WIN_BYPASS" : "WIN", p, key, q.entry().type());
                successEffects(p, center);
                m().send(p, "success", resolvers(p, q));
                if (dropped) {
                    m().send(p, "success-dropped");
                }
                log(p, key, q, roll, q.bypass() ? "SUCCESS_BYPASS" : "SUCCESS");
                plugin.stats().record(p.getUniqueId(), q.entry().type(), true, q.bypass() ? 0 : q.cost());
                plugin.announcer().announceWin(p, q);
            } else if (q.failMode() == FailMode.DESTROY) {
                failEffects(p, center);
                m().send(p, "fail-destroy", resolvers(p, q));
                log(p, key, q, roll, "FAIL_DESTROY");
                plugin.stats().record(p.getUniqueId(), q.entry().type(), false, q.cost());
                plugin.announcer().announceFail(p, q, true);
            } else {
                CreatureSpawner fresh = spawnerState(block);
                if (fresh != null) {
                    fresh.getPersistentDataContainer().set(Keys.COOLDOWN_UNTIL, PersistentDataType.LONG,
                            System.currentTimeMillis() + q.cooldownSeconds() * 1000L);
                    fresh.update(true, false);
                }
                failEffects(p, center);
                m().send(p, "fail-cooldown", resolvers(p, q,
                        Placeholder.unparsed("time", Format.duration(q.cooldownSeconds()))));
                log(p, key, q, roll, "FAIL_COOLDOWN");
                plugin.stats().record(p.getUniqueId(), q.entry().type(), false, q.cost());
                plugin.announcer().announceFail(p, q, false);
            }
        } finally {
            locks.remove(key);
        }
    }

    private Economy checkBalance(Player p, BlockKey key, Quote q) {
        Economy eco = economy();
        if (eco == null) {
            m().send(p, "economy-missing");
            return null;
        }
        boolean enough;
        double missing;
        try {
            enough = eco.has(p, q.cost());
            missing = enough ? 0 : q.cost() - eco.getBalance(p);
        } catch (RuntimeException ex) {
            log(p, key, q, -1, "ECONOMY_ERROR(balance: " + ex.getClass().getSimpleName() + ")");
            m().send(p, "balance-unavailable");
            return null;
        }
        if (!enough) {
            m().send(p, "no-money",
                    Placeholder.unparsed("cost", Format.money(q.cost(), s())),
                    Placeholder.unparsed("missing", Format.money(Math.max(missing, 0), s())));
            log(p, key, q, -1, "NO_MONEY");
            return null;
        }
        return eco;
    }

    private boolean charge(Player p, BlockKey key, Quote q, Economy eco) {
        // Sağlayıcı parayı çektikten sonra da hata verebilir. İkinci çekim veya iade yapma.
        EconomyResponse response;
        try {
            response = eco.withdrawPlayer(p, q.cost());
        } catch (RuntimeException ex) {
            return unconfirmed(p, key, q, ex.getClass().getSimpleName());
        }
        if (response == null) {
            return unconfirmed(p, key, q, "null");
        }
        if (!response.transactionSuccess()) {
            String error = response.errorMessage == null ? "bilinmeyen hata" : response.errorMessage;
            m().sendEconomyError(p, error);
            log(p, key, q, -1, "ECONOMY_ERROR(" + error + ")");
            return false;
        }
        return true;
    }

    private boolean unconfirmed(Player p, BlockKey key, Quote q, String reason) {
        log(p, key, q, -1, "ECONOMY_ERROR(withdraw_unconfirmed: " + reason + ")");
        plugin.getLogger().warning("Ödeme sonucu doğrulanamadı. Oyuncu " + p.getUniqueId()
                + ", blok " + key + ", bedel " + q.cost() + " (" + reason + ")");
        m().send(p, "payment-unconfirmed");
        return false;
    }

    // ───────────────────────────── Eşya ─────────────────────────────

    public String displayName(EntityType type) {
        SpawnerEntry e = s().spawners.get(type);
        if (e != null) {
            return e.displayName();
        }
        return "<lang:" + type.translationKey() + "> Spawnerı";
    }

    /** Kimlik için görünür yazıya veya oyuncunun UUID’sine güvenilmez. */
    public static UUID identity(String raw) {
        if (raw == null || raw.length() != 36) {
            return null;
        }
        try {
            UUID id = UUID.fromString(raw);
            return id.toString().equalsIgnoreCase(raw) ? id : null;
        } catch (IllegalArgumentException ignored) {
            return null;
        }
    }

    /** ExcellentEnchants tarafından oluşturulan eşyanın da türünü ve mevcut açıklamasını korur. */
    public void identify(ItemStack item, UUID id) {
        item.editMeta(meta -> {
            meta.getPersistentDataContainer().set(Keys.SPAWNER_ID, PersistentDataType.STRING, id.toString());
            List<Component> previous = meta.lore();
            List<Component> lore = previous == null ? new ArrayList<>() : new ArrayList<>(previous);
            if (lore.size() < 256) {
                lore.add(m().get("info.identity", Placeholder.unparsed("id", id.toString())));
                meta.lore(lore);
            }
        });
    }

    public void recordIdentity(UUID id, String action, Player player, BlockKey key, EntityType type) {
        if (s().auditLog) {
            plugin.audit().writeIdentity(id + " | " + action + " | " + player.getUniqueId()
                    + " | " + player.getName() + " | " + key + " | " + type);
        }
    }

    /** Mob türü korunmuş spawner eşyası. */
    public ItemStack createItem(EntityType type, int amount) {
        ItemStack item = ItemStack.of(Material.SPAWNER, amount);
        TagResolver r = TagResolver.resolver(
                Placeholder.parsed("mob", displayName(type)),
                Placeholder.parsed("entity", "<lang:" + type.translationKey() + ">"),
                Placeholder.unparsed("type", type.name()));
        item.editMeta(BlockStateMeta.class, meta -> {
            BlockState st = meta.getBlockState();
            if (st instanceof CreatureSpawner cs) {
                cs.setSpawnedType(type);
                meta.setBlockState(cs);
            }
            meta.displayName(Messages.mm().deserialize(s().itemName, r));
            List<Component> lore = new ArrayList<>();
            for (String line : s().itemLore) {
                lore.add(Messages.mm().deserialize(line, r));
            }
            meta.lore(lore);
            meta.getPersistentDataContainer().set(Keys.ITEM_MOB, PersistentDataType.STRING, type.getKey().toString());
        });
        return item;
    }

    /** Spawner eşyasındaki mob türü: önce kendi PDC anahtarımız, yoksa BlockStateMeta. */
    public static EntityType itemType(ItemStack item) {
        if (item == null || item.getType() != Material.SPAWNER || !item.hasItemMeta()) {
            return null;
        }
        String raw = item.getItemMeta().getPersistentDataContainer().get(Keys.ITEM_MOB, PersistentDataType.STRING);
        if (raw != null) {
            for (EntityType t : EntityType.values()) {
                if (t != EntityType.UNKNOWN && t.getKey().toString().equals(raw)) {
                    return t;
                }
            }
        }
        if (item.getItemMeta() instanceof BlockStateMeta bsm && bsm.hasBlockState()
                && bsm.getBlockState() instanceof CreatureSpawner cs) {
            return cs.getSpawnedType();
        }
        return null;
    }

    /** Envantere koyar; sığmayanı oyuncunun dibine bırakır. Yere bir şey düştüyse true. */
    public static boolean give(Player p, ItemStack item) {
        Map<Integer, ItemStack> left = p.getInventory().addItem(item);
        for (ItemStack rest : left.values()) {
            Item dropped = p.getWorld().dropItemNaturally(p.getLocation(), rest);
            dropped.setOwner(p.getUniqueId());
        }
        return !left.isEmpty();
    }

    /** Yere konan spawner'ı oyuncuya ait olarak işaretler. */
    public static void markPlayerPlaced(CreatureSpawner cs, UUID owner, EntityType type) {
        if (type != null) {
            cs.setSpawnedType(type);
        }
        PersistentDataContainer pdc = cs.getPersistentDataContainer();
        pdc.set(Keys.PLAYER_PLACED, PersistentDataType.BYTE, (byte) 1);
        pdc.set(Keys.OWNER, PersistentDataType.STRING, owner.toString());
        pdc.remove(Keys.COOLDOWN_UNTIL);
        cs.update(true, false);
    }

    /** player_placed ve owner etiketlerini kaldırır: spawner yeniden doğal sayılır. */
    public static void markNatural(CreatureSpawner cs) {
        PersistentDataContainer pdc = cs.getPersistentDataContainer();
        pdc.remove(Keys.PLAYER_PLACED);
        pdc.remove(Keys.OWNER);
        pdc.remove(Keys.SPAWNER_ID);
        cs.update(true, false);
    }

    // ───────────────────────────── Yardımcılar ─────────────────────────────

    /** Görüntüleme amaçlı sorgunun hatası, tamamlanmış bir işlemin kaydını kesmemeli. */
    public OptionalDouble displayBalance(Player p) {
        Economy eco = economy();
        try {
            return OptionalDouble.of(eco == null ? 0 : eco.getBalance(p));
        } catch (RuntimeException ex) {
            plugin.getLogger().warning("Bakiye okunamadı (" + ex.getClass().getSimpleName() + ")");
            return OptionalDouble.empty();
        }
    }

    public TagResolver resolvers(Player p, Quote q, TagResolver... extra) {
        return resolvers(q, displayBalance(p), extra);
    }

    public TagResolver resolvers(Quote q, OptionalDouble balance, TagResolver... extra) {
        List<TagResolver> list = new ArrayList<>(List.of(
                Placeholder.parsed("mob", q.entry().displayName()),
                Placeholder.unparsed("type", q.entry().type().name()),
                Placeholder.unparsed("cost", Format.money(q.bypass() ? 0 : q.cost(), s())),
                Placeholder.unparsed("base", Format.percent(q.base())),
                Placeholder.unparsed("silk", Format.percent(q.silk())),
                Placeholder.unparsed("rank", Format.percent(q.rank())),
                Placeholder.unparsed("chance", Format.percent(q.chance())),
                Placeholder.unparsed("cap", Format.percent(s().maxTotalChance)),
                Placeholder.unparsed("balance", balance.isPresent() ? Format.money(balance.getAsDouble(), s()) : "—")));
        TagResolver numbers = TagResolver.resolver(list);
        String silkKey = !s().silkBonusEnabled || q.entry().silkBonus() <= 0 ? "menu.silk-disabled"
                : q.silk() > 0 ? "menu.silk-active" : "menu.silk-hint";
        String rankKey = q.rank() > 0 ? "menu.rank-active" : "menu.rank-none";
        TagResolver potential = Placeholder.unparsed("silk_potential", Format.percent(q.entry().silkBonus()));
        list.add(Placeholder.component("silk_line", m().get(silkKey, numbers, potential)));
        list.add(Placeholder.component("rank_line", m().get(rankKey, numbers)));
        list.addAll(List.of(extra));
        return TagResolver.resolver(list);
    }

    public Economy economy() {
        RegisteredServiceProvider<Economy> rsp = plugin.getServer().getServicesManager().getRegistration(Economy.class);
        return rsp == null ? null : rsp.getProvider();
    }

    private void successEffects(Player p, Location c) {
        s().sound("success").play(p);
        s().sound("success-extra").play(p);
        c.getWorld().spawnParticle(Particle.TOTEM_OF_UNDYING, c, 60, 0.4, 0.5, 0.4, 0.25);
        c.getWorld().spawnParticle(Particle.HAPPY_VILLAGER, c, 25, 0.5, 0.5, 0.5, 0.0);
    }

    private void failEffects(Player p, Location c) {
        s().sound("fail").play(p);
        s().sound("fail-extra").play(p);
        c.getWorld().spawnParticle(Particle.LARGE_SMOKE, c, 30, 0.3, 0.4, 0.3, 0.02);
        c.getWorld().spawnParticle(Particle.DUST, c, 40, 0.45, 0.45, 0.45, 0.0,
                new Particle.DustOptions(org.bukkit.Color.fromRGB(0xFF5C5C), 1.4f));
    }

    private void log(Player p, BlockKey key, Quote q, double roll, String result) {
        if (!s().auditLog) {
            return;
        }
        plugin.audit().write(String.format(Locale.ROOT,
                "%s | %s | %s | %s | cost=%.2f | chance=%.2f | roll=%s | %s",
                p.getUniqueId(), p.getName(), key, q.entry().type().name(), q.bypass() ? 0.0 : q.cost(), q.chance(),
                roll < 0 ? "-" : String.format(Locale.ROOT, "%.4f", roll), result));
    }
}
