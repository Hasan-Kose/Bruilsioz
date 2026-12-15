# 1.0.0 dosyalarını taklit eder: file-version yok, kendi değerler, eski metin.
mkdir -p plugins/SansSpawner
cat > plugins/SansSpawner/config.yml <<'C'
# Benim notum
settings:
  fail-mode: "COOLDOWN"
  max-total-chance: 77.0
worlds:
  enabled-worlds: ["world"]
C
cat > plugins/SansSpawner/spawners.yml <<'C'
ZOMBIE:
  display-name: "Benim Zombim"
  cost: 1234.0
  chance: 42.0
CAVE_SPIDER:
  display-name: "Mağara Örümceği"
  cost: 7777.0
  chance: 11.0
  broadcast-on-win: false
C
cat > plugins/SansSpawner/messages.yml <<'C'
prefix: "<red>ESKI ÖNEK › "
cancelled: "ESKI METIN"
C
