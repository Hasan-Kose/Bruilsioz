package com.grainlord.sansspawner;

import org.bukkit.Bukkit;
import org.bukkit.World;
import org.bukkit.block.Block;

import java.util.UUID;

/** Bellek içi kilit ve bekleyen onaylar için blok koordinatı. */
public record BlockKey(UUID world, int x, int y, int z) {

    public static BlockKey of(Block b) {
        return new BlockKey(b.getWorld().getUID(), b.getX(), b.getY(), b.getZ());
    }

    public Block block() {
        World w = Bukkit.getWorld(world);
        return w == null ? null : w.getBlockAt(x, y, z);
    }

    @Override
    public String toString() {
        World w = Bukkit.getWorld(world);
        return (w == null ? world.toString() : w.getName()) + " " + x + " " + y + " " + z;
    }
}
