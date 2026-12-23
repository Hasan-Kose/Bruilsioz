package com.grainlord.sansspawner;

import org.bukkit.NamespacedKey;

/** PDC anahtarları. Ad alanı belgedeki gibi sabit: {@code sansspawner:*}. */
public final class Keys {

    /** Blok: oyuncu tarafından yerleştirildi (byte 1). Yoksa spawner doğaldır. */
    public static final NamespacedKey PLAYER_PLACED = new NamespacedKey("sansspawner", "player_placed");
    /** Blok: yerleştiren oyuncunun UUID'si (string). */
    public static final NamespacedKey OWNER = new NamespacedKey("sansspawner", "owner");
    /** Blok: COOLDOWN modunda, yeniden denenebileceği an (epoch ms). */
    public static final NamespacedKey COOLDOWN_UNTIL = new NamespacedKey("sansspawner", "cooldown_until");
    /** Eşya: spawner'ın mob türü (EntityType anahtarı, ör. minecraft:zombie). */
    public static final NamespacedKey ITEM_MOB = new NamespacedKey("sansspawner", "mob");

    /** Aynı spawner eşyası ve yerleştirildiği blok arasında taşınan UUID. */
    public static final NamespacedKey SPAWNER_ID = new NamespacedKey("sansspawner", "spawner_id");

    private Keys() {
    }
}
