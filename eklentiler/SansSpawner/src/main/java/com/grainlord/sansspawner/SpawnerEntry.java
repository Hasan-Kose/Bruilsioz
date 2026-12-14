package com.grainlord.sansspawner;

import org.bukkit.entity.EntityType;

/** config.yml → spawners.&lt;TÜR&gt; */
public record SpawnerEntry(EntityType type, String displayName, double cost, double chance, double silkBonus) {
}
