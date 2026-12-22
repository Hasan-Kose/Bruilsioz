#!/usr/bin/env bash
set -eu
: "${SRV:?Boş, yerel Paper test sunucusunun dizini gerekli}"
grep -qx 'server-ip=127.0.0.1' "$SRV/server.properties"
test ! -e "$SRV/world"
src=$(dirname "$0")
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
cat >"$out/plugin.yml" <<'YAML'
name: ChunkProbe
main: lab.ChunkProbe
version: '1.0'
api-version: '26.1'
YAML
cp_jars=$(find "$SRV/libraries" -name '*.jar' -printf '%p:')
javac -proc:none --release 25 -encoding UTF-8 -cp "$cp_jars" -d "$out" "$src/ChunkProbe.java"
jar cf "$SRV/plugins/ChunkProbe.jar" -C "$out" .
