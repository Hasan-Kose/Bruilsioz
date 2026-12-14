package com.grainlord.sansspawner;

/** Bir oyuncu için o anki bedel ve şans dökümü. */
public record Quote(SpawnerEntry entry, double cost, double base, double silk, double rank, double chance, boolean bypass) {
}
