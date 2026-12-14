mkdir -p plugins/SansSpawner
cat > plugins/SansSpawner/config.yml <<'Y'
settings:
  fail-mode: "DESTROY"
worlds:
  enabled-worlds: ["world"]
spawners:
  ZOMBIE:
    display-name: "Eski Zombi"
    cost: 1234.0
    chance: 42.0
  BLAZE:
    display-name: "Eski Blaze"
    cost: 99999.0
    chance: 5.0
Y
