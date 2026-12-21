package com.grainlord.sansspawner;

/** Oyuncunun onayına sunulan bedel, şans ve başarısızlık koşulları. */
public record Quote(SpawnerEntry entry, double cost, double base, double silk, double rank, double chance,
                    boolean bypass, FailMode failMode, long cooldownSeconds) {

    boolean hasWorseFailureThan(Quote shown) {
        return !bypass && chance < 100 && shown.failMode == FailMode.COOLDOWN
                && (failMode == FailMode.DESTROY || cooldownSeconds > shown.cooldownSeconds);
    }
}
