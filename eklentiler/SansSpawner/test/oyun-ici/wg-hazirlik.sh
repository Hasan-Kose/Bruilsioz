mkdir -p plugins/WorldGuard/worlds/world
cat > plugins/WorldGuard/worlds/world/regions.yml <<'Y'
regions:
  koruma:
    min: {x: 20.0, y: -64.0, z: 20.0}
    max: {x: 30.0, y: 0.0, z: 30.0}
    members: {}
    flags: {}
    owners: {}
    type: cuboid
    priority: 0
Y
