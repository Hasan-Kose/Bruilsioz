package com.grainlord.sansspawner.listener;

import com.grainlord.sansspawner.BlockKey;
import com.grainlord.sansspawner.Keys;
import com.grainlord.sansspawner.RecentPlacements;
import com.grainlord.sansspawner.SansSpawnerPlugin;
import com.grainlord.sansspawner.Settings;
import com.grainlord.sansspawner.SpawnerService;
import net.kyori.adventure.text.minimessage.tag.resolver.Placeholder;
import org.bukkit.Bukkit;
import org.bukkit.ExplosionResult;
import org.bukkit.GameMode;
import org.bukkit.Material;
import org.bukkit.World;
import org.bukkit.block.Block;
import org.bukkit.block.CreatureSpawner;
import org.bukkit.entity.EntityType;
import org.bukkit.entity.Item;
import org.bukkit.entity.Player;
import org.bukkit.event.Event;
import org.bukkit.event.EventHandler;
import org.bukkit.event.EventPriority;
import org.bukkit.event.Listener;
import org.bukkit.event.block.Action;
import org.bukkit.event.block.BlockBreakEvent;
import org.bukkit.event.block.BlockExplodeEvent;
import org.bukkit.event.block.BlockPlaceEvent;
import org.bukkit.event.entity.EntityExplodeEvent;
import org.bukkit.event.entity.ItemSpawnEvent;
import org.bukkit.event.entity.PlayerDeathEvent;
import org.bukkit.event.inventory.InventoryPickupItemEvent;
import org.bukkit.event.player.PlayerChangedWorldEvent;
import org.bukkit.event.player.PlayerInteractEvent;
import org.bukkit.event.player.PlayerQuitEvent;
import org.bukkit.inventory.EquipmentSlot;
import org.bukkit.inventory.ItemStack;
import org.bukkit.persistence.PersistentDataType;

import java.util.Collections;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

public final class SpawnerListener implements Listener {

    private final RecentPlacements recentPlacements;
    private final SansSpawnerPlugin plugin;
    private record SilkDrop(EntityType type, UUID id, boolean silkTouch) {}

    private final Map<BlockBreakEvent, SilkDrop> pendingSilk = new IdentityHashMap<>();
    private final Set<BlockBreakEvent> noDropBreaks = Collections.newSetFromMap(new IdentityHashMap<>());

    public SpawnerListener(SansSpawnerPlugin plugin, RecentPlacements recentPlacements) {
        this.recentPlacements = recentPlacements;
        this.plugin = plugin;
    }

    private Settings s() {
        return plugin.settings();
    }

    private SpawnerService service() {
        return plugin.service();
    }

    /**
     * Shift + Sağ Tık. HIGH önceliğinde çalışır: bölge koruma eklentileri (WorldGuard,
     * UltimateClaims …) etkileşimi reddettiyse yalnızca aynı oyuncunun bu bloktaki çift tık teklifi iptal edilir.
     */
    @EventHandler(priority = EventPriority.HIGH)
    public void onInteract(PlayerInteractEvent e) {
        if (e.getAction() != Action.RIGHT_CLICK_BLOCK) {
            return;
        }
        Block block = e.getClickedBlock();
        if (block == null || block.getType() != Material.SPAWNER) {
            return;
        }
        Player p = e.getPlayer();

        // Spawn yumurtasıyla tür değiştirme (doğal ya da oyuncu spawner'ı fark etmez)
        ItemStack hand = e.getItem();
        if (s().blockSpawnEggChange && hand != null && hand.getType().name().endsWith("_SPAWN_EGG")
                && !p.hasPermission(SpawnerService.PERM_ADMIN)) {
            e.setCancelled(true);
            if (e.getHand() == EquipmentSlot.HAND) {
                plugin.messages().send(p, "egg-blocked");
            }
            return;
        }

        if (e.useInteractedBlock() == Event.Result.DENY) {
            // İzin geri geldiğinde ilk tık reddedilen teklifi onaylamasın.
            if (e.getHand() == EquipmentSlot.HAND) {
                service().cancelPending(p, block);
            }
            return;
        }
        if (!service().isManagedNatural(block)) {
            return;
        }
        if (s().requireShift && !p.isSneaking()) {
            if (e.getHand() == EquipmentSlot.HAND && (e.getItem() == null || !e.getItem().getType().isBlock())) {
                service().hint(p, block);
            }
            return;
        }
        // İki el olayından yalnızca ana el işlem başlatır; yan el de iptal edilir ki blok konmasın.
        e.setCancelled(true);
        if (e.getHand() != EquipmentSlot.HAND) {
            return;
        }
        service().begin(p, block);
    }

    /** Doğal spawner'ı ödeme yapmadan kırma denemesi. */
    @EventHandler(priority = EventPriority.HIGH, ignoreCancelled = true)
    public void onBreak(BlockBreakEvent e) {
        Block block = e.getBlock();
        CreatureSpawner cs = SpawnerService.spawnerState(block);
        if (cs == null || !service().worldEnabled(block.getWorld())) {
            return;
        }
        Player p = e.getPlayer();

        if (!SpawnerService.isNatural(cs)) {
            handlePlayerPlacedBreak(e, p, cs);
            return;
        }

        if (!s().blockNaturalBreak || p.getGameMode() == GameMode.CREATIVE) {
            return; // yaratıcı moddaki yetkililer serbestçe kırabilir
        }
        if (s().naturalBreakMode == Settings.NaturalBreakMode.NO_DROP) {
            e.setDropItems(false);
            if (hasSilkSpawner(p)) {
                noDropBreaks.add(e);
            }
            plugin.messages().send(p, "break-no-drop");
            return;
        }
        e.setCancelled(true);
        if (s().breakOpensMenu && s().confirmMode == Settings.ConfirmMode.GUI) {
            service().begin(p, block);
        } else {
            // Kırma, CLICK_TWICE için ne ilk tık ne de ödeme onayıdır.
            service().cancelPending(p, block);
            plugin.messages().send(p, "break-blocked");
        }
    }

    /** WorldGuard veya başka bir eklenti kırmayı iptal ederse teklifler geçerli kalır. */
    @EventHandler(priority = EventPriority.MONITOR, ignoreCancelled = true)
    public void onSpawnerBroken(BlockBreakEvent e) {
        Block block = e.getBlock();
        if (block.getType() == Material.SPAWNER) {
            service().invalidateConfirmations(BlockKey.of(block));
        }
    }

    /** Patlama (TNT, creeper, kristal …) doğal spawner'ı ödemesiz yok etmesin. */
    @EventHandler(priority = EventPriority.HIGH, ignoreCancelled = true)
    public void onEntityExplode(EntityExplodeEvent e) {
        shieldNatural(e.blockList());
    }

    /** Blok kaynaklı patlama (yatak, solunum çapası). */
    @EventHandler(priority = EventPriority.HIGH, ignoreCancelled = true)
    public void onBlockExplode(BlockExplodeEvent e) {
        shieldNatural(e.blockList());
    }

    // Koruma eklentileri blok listesini daralttıktan sonra kalan spawner'ları işle.
    @EventHandler(priority = EventPriority.MONITOR, ignoreCancelled = true)
    public void afterEntityExplode(EntityExplodeEvent e) {
        invalidateExplodedSpawners(e.getExplosionResult(), e.blockList());
    }

    @EventHandler(priority = EventPriority.MONITOR, ignoreCancelled = true)
    public void afterBlockExplode(BlockExplodeEvent e) {
        invalidateExplodedSpawners(e.getExplosionResult(), e.blockList());
    }

    private void invalidateExplodedSpawners(ExplosionResult result, List<Block> blocks) {
        if (result != ExplosionResult.DESTROY && result != ExplosionResult.DESTROY_WITH_DECAY) {
            return;
        }
        for (Block block : blocks) {
            if (block.getType() == Material.SPAWNER) {
                service().invalidateConfirmations(BlockKey.of(block));
            }
        }
    }

    private void shieldNatural(List<Block> blocks) {
        if (!s().protectNaturalFromExplosions) {
            return;
        }
        blocks.removeIf(b -> {
            if (b.getType() != Material.SPAWNER || !service().worldEnabled(b.getWorld())) {
                return false;
            }
            CreatureSpawner cs = SpawnerService.spawnerState(b);
            return cs != null && SpawnerService.isNatural(cs);
        });
    }

    private void handlePlayerPlacedBreak(BlockBreakEvent e, Player p, CreatureSpawner cs) {
        if (p.getGameMode() == GameMode.CREATIVE) {
            return;
        }
        boolean silkTouch = s().silkPickup && SpawnerService.hasSilkPickaxe(p);
        boolean silkSpawner = hasSilkSpawner(p);
        if (!silkTouch && !silkSpawner) {
            return;
        }
        if (s().ownerOnly && !p.hasPermission(SpawnerService.PERM_ADMIN)) {
            String owner = cs.getPersistentDataContainer().get(Keys.OWNER, PersistentDataType.STRING);
            if (owner != null && !owner.equals(p.getUniqueId().toString())) {
                e.setCancelled(true);
                plugin.messages().send(p, "not-owner");
                return;
            }
        }
        EntityType type = cs.getSpawnedType();
        if (type == null) {
            return;
        }
        UUID id = SpawnerService.identity(cs.getPersistentDataContainer().get(Keys.SPAWNER_ID, PersistentDataType.STRING));
        if (silkTouch) {
            e.setDropItems(false);
            e.setExpToDrop(0);
        }
        // Kimliksiz eski bloklara yalnızca eşya çıktığında kalıcı kimlik verilir.
        pendingSilk.put(e, new SilkDrop(type, id == null ? UUID.randomUUID() : id, silkTouch));
    }

    private static boolean hasSilkSpawner(Player p) {
        return p.getInventory().getItemInMainHand().getEnchantments().keySet().stream()
                .anyMatch(enchant -> enchant.getKey().getKey().equals("silk_spawner"));
    }

    // Silk Spawner, blok ganimetinden bağımsız olarak doğrudan dünyaya eşya bırakır.
    // Yalnızca o kırma olayı sürerken aynı blokta oluşan spawner eşyasını engelle.
    @EventHandler(priority = EventPriority.HIGHEST, ignoreCancelled = true)
    public void onSpawnerDrop(ItemSpawnEvent e) {
        if ((noDropBreaks.isEmpty() && pendingSilk.isEmpty()) || e.getEntity().getItemStack().getType() != Material.SPAWNER) {
            return;
        }
        Block block = e.getLocation().getBlock();
        for (BlockBreakEvent breaking : noDropBreaks) {
            if (breaking.getBlock().equals(block)) {
                e.setCancelled(true);
                return;
            }
        }
        // Silk Spawner doğrudan eşya çıkardıysa aynı kırma için ikinci eşya üretme.
        for (var entry : pendingSilk.entrySet()) {
            BlockBreakEvent breaking = entry.getKey();
            if (!breaking.isCancelled() && breaking.getBlock().equals(block) && hasSilkSpawner(breaking.getPlayer())) {
                SilkDrop drop = entry.getValue();
                ItemStack stack = e.getEntity().getItemStack();
                if (stack.getAmount() != 1) {
                    return;
                }
                pendingSilk.remove(breaking);
                service().identify(stack, drop.id());
                e.getEntity().setItemStack(stack);
                protectPickup(e.getEntity(), breaking.getPlayer());
                service().recordIdentity(drop.id(), "DROP_EE", breaking.getPlayer(), BlockKey.of(block), drop.type());
                return;
            }
        }
    }

    @EventHandler(priority = EventPriority.HIGHEST)
    public void finishSilkPickup(BlockBreakEvent e) {
        if (noDropBreaks.remove(e)) {
            e.setDropItems(false);
            return;
        }
        // İptal edilmiş olayları da temizle. Silk Spawner tetiklendiğinde ExcellentEnchants
        // kendi eşyasını düşürür ve HIGH sırasında dropItems değerini tekrar true yapar.
        SilkDrop drop = pendingSilk.remove(e);
        if (drop != null && drop.silkTouch() && !e.isCancelled() && !e.isDropItems()) {
            dropSpawner(e, drop);
        }
    }

    private void dropSpawner(BlockBreakEvent e, SilkDrop drop) {
        EntityType type = drop.type();
        Player p = e.getPlayer();
        Block block = e.getBlock();
        ItemStack reward = service().createItem(type, 1);
        service().identify(reward, drop.id());
        Item dropped = block.getWorld().dropItemNaturally(block.getLocation().toCenterLocation(), reward);
        protectPickup(dropped, p);
        service().recordIdentity(drop.id(), "DROP_SILK", p, BlockKey.of(block), type);
        plugin.messages().send(p, "silk-pickup", Placeholder.parsed("mob", service().displayName(type)));
    }

    // Koruma yalnızca yerdeki eşyaya aittir. Teslimden sonra oyuncu eşyayı devredebilir.
    private void protectPickup(Item item, Player breaker) {
        if (s().ownerOnly) {
            item.setOwner(breaker.getUniqueId());
        }
    }

    /** Sahipli ödülleri ve geri alınan spawner’ları huniye aktarma. */
    @EventHandler(priority = EventPriority.HIGHEST, ignoreCancelled = true)
    public void onInventoryPickup(InventoryPickupItemEvent e) {
        Item item = e.getItem();
        if (item.getOwner() == null) {
            return;
        }
        ItemStack stack = item.getItemStack();
        if (stack.getType() != Material.SPAWNER) {
            return;
        }
        // Silk Spawner eşyasında mob etiketi olmayabilir, ancak kimlik korunur.
        var data = stack.getPersistentDataContainer();
        if (data.has(Keys.ITEM_MOB, PersistentDataType.STRING)
                || SpawnerService.identity(data.get(Keys.SPAWNER_ID, PersistentDataType.STRING)) != null) {
            e.setCancelled(true);
        }
    }

    /** Oyuncunun koyduğu her spawner player_placed = true ve owner = UUID alır. */
    @EventHandler(priority = EventPriority.MONITOR, ignoreCancelled = true)
    public void onPlace(BlockPlaceEvent e) {
        Block block = e.getBlockPlaced();
        if (block.getType() != Material.SPAWNER) {
            return;
        }
        CreatureSpawner cs = SpawnerService.spawnerState(block);
        if (cs == null) {
            return;
        }
        // Vanilla, OP olmayan oyunculara eşyadaki blok verisini uygulamaz; türü kendimiz yazıyoruz.
        EntityType type = SpawnerService.itemType(e.getItemInHand());
        UUID id = SpawnerService.identity(e.getItemInHand().getPersistentDataContainer()
                .get(Keys.SPAWNER_ID, PersistentDataType.STRING));
        if (id != null) {
            cs.getPersistentDataContainer().set(Keys.SPAWNER_ID, PersistentDataType.STRING, id.toString());
        }
        SpawnerService.markPlayerPlaced(cs, e.getPlayer().getUniqueId(), type);
        if (id != null && s().auditLog) {
            BlockKey here = BlockKey.of(block);
            service().recordIdentity(id, "PLACE", e.getPlayer(), here, cs.getSpawnedType());
            checkPlacement(id, here);
        }
    }

    private void checkPlacement(UUID id, BlockKey here) {
        BlockKey previous = recentPlacements.remember(id, here);
        if (previous == null || previous.equals(here)) {
            return;
        }

        // Geçmiş kaydı tek başına kanıt değildir. Eski konumu yüklemeden doğrula.
        World world = Bukkit.getWorld(previous.world());
        if (world == null || !world.isChunkLoaded(previous.x() >> 4, previous.z() >> 4)) {
            return;
        }
        CreatureSpawner old = SpawnerService.spawnerState(world.getBlockAt(previous.x(), previous.y(), previous.z()));
        if (old == null || SpawnerService.isNatural(old)) {
            return;
        }
        var data = old.getPersistentDataContainer();
        if (data.has(Keys.SPAWNER_ID, PersistentDataType.STRING)
                && id.equals(SpawnerService.identity(data.get(Keys.SPAWNER_ID, PersistentDataType.STRING)))) {
            plugin.getLogger().warning("Spawner kimliği çakışması: " + id + " | " + previous + " | " + here);
        }
    }

    @EventHandler(priority = EventPriority.MONITOR, ignoreCancelled = true)
    public void onDeath(PlayerDeathEvent e) {
        // Aynı dünyada yeniden doğarken dünya değişimi olayı tetiklenmez.
        service().clearConfirmations(e.getEntity().getUniqueId());
    }

    @EventHandler
    public void onWorldChange(PlayerChangedWorldEvent e) {
        // Oyuncu geri döndüğünde ilk tıklama eski tekliften ücret almamalı.
        service().clearConfirmations(e.getPlayer().getUniqueId());
    }

    @EventHandler
    public void onQuit(PlayerQuitEvent e) {
        service().forget(e.getPlayer().getUniqueId());
    }
}
