package com.grainlord.sansspawner;

import org.bukkit.entity.EntityType;

/** spawners.yml → &lt;TÜR&gt; */
public record SpawnerEntry(EntityType type, String displayName, double cost, double chance, double silkBonus,
                           boolean broadcastOnWin) {
}
