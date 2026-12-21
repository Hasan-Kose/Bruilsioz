#!/usr/bin/env bash
set -eu
: "${SRV:?Boş, yerel Paper test sunucusunun dizini gerekli}"
grep -qx 'server-ip=127.0.0.1' "$SRV/server.properties"
src=$(dirname "$0")
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
cp "$src/plugin.yml" "$out/"
cp_jars=$(find "$SRV/libraries" -name '*.jar' -printf '%p:')
javac --release 25 -encoding UTF-8 -cp "${cp_jars}$SRV/plugins/Vault.jar" -d "$out" "$src/VaultFaults.java"
jar cf "$SRV/plugins/VaultFaults.jar" -C "$out" .
