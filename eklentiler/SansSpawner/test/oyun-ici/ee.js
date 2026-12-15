// ExcellentEnchants Silk Spawner ile etkileşim.
const H = require('./harness');
const { Vec3 } = H;
const count = b => b.inventory.items().filter(i => i.name === 'spawner').reduce((a, i) => a + i.count, 0);
const nearDrops = b => Object.values(b.entities).filter(e => e.name === 'item' && e.position.distanceTo(b.entity.position) < 6).length;
(async () => {
  // Silk Spawner'ın tetiklenme şansı varsayılan 0: ilk açılışta oluşan dosyada %100 yap, yeniden başlat.
  await H.startServer(); await H.stopServer();
  const fs = require('fs'), path = require('path');
  const ef = path.join(process.env.SRV, 'plugins/ExcellentEnchants/enchants/silk_spawner.yml');
  fs.writeFileSync(ef, fs.readFileSync(ef, 'utf8').replace(/(Trigger_Chance:\n\s+Base: )[\d.]+/, '$1100.0'));
  await H.startServer();
  H.cmd('gamerule doMobSpawning false'); H.cmd('gamerule spawnerBlocksWork false');
  const ali = await H.joinBot('Ali');
  await H.sleep(1000);
  H.cmd('deop Ali'); H.cmd('gamemode survival Ali'); H.cmd('clear Ali');
  H.cmd('tp Ali 0.5 -60 0.5 0 0');
  console.log(await H.cmdWait('minecraft:give Ali minecraft:diamond_pickaxe[enchantments={"excellentenchants:silk_spawner":1}]', /Gave|Unknown|rror|Expected/));
  await H.sleep(800);
  const pick = ali.inventory.items().find(i => i.name === 'diamond_pickaxe');
  await ali.equip(pick, 'hand');

  // 1) Doğal spawner + EE Silk Spawner
  H.cmd('setblock 0 -60 2 minecraft:spawner{SpawnData:{entity:{id:"minecraft:blaze"}}}'); await H.sleep(800);
  const p = new Vec3(0, -60, 2);
  const wp = new Promise(r => { ali.once('windowOpen', r); setTimeout(() => r(null), 5000); });
  ali.dig(ali.blockAt(p)).catch(() => {});
  const w = await wp;
  if (w) ali.closeWindow(w);
  await H.sleep(1500);
  H.check('EE doğal: blok yerinde', ali.blockAt(p).name === 'spawner', ali.blockAt(p).name);
  H.check('EE doğal: yerde eşya yok', nearDrops(ali) === 0, nearDrops(ali));
  H.check('EE doğal: envanterde spawner yok', count(ali) === 0);

  // 2) Oyuncu spawnerı + EE Silk Spawner (bizim geri alma devrede değil, EE düşürür)
  H.cmd('sansspawner give Ali ZOMBIE 1'); await H.sleep(800);
  H.cmd('setblock 3 -61 0 minecraft:stone'); await H.sleep(300);
  const sp = ali.inventory.items().find(i => i.name === 'spawner');
  await ali.equip(sp, 'hand');
  await ali.placeBlock(ali.blockAt(new Vec3(3, -61, 0)), new Vec3(0, 1, 0)).catch(() => {});
  await H.sleep(500);
  await ali.equip(ali.inventory.items().find(i => i.name === 'diamond_pickaxe'), 'hand');
  await ali.dig(ali.blockAt(new Vec3(3, -60, 0))).catch(e => console.log('dig', e.message));
  await H.sleep(1000);
  H.cmd('tp Ali 3.5 -60 0.5'); await H.sleep(1500);
  const items = ali.inventory.items().filter(i => i.name === 'spawner');
  H.check('EE oyuncu spawnerı: tek eşya düştü', count(ali) === 1, count(ali));
  // EE eşyasını yere koy: tür korunuyor mu, player_placed alıyor mu
  if (items[0]) {
    H.cmd('setblock 5 -61 0 minecraft:stone'); H.cmd('tp Ali 4.5 -60 0.5'); await H.sleep(800);
    await ali.equip(items[0], 'hand');
    await ali.placeBlock(ali.blockAt(new Vec3(5, -61, 0)), new Vec3(0, 1, 0)).catch(() => {});
    await H.sleep(600);
    const nbt = await H.cmdWait('data get block 5 -60 0', /has the following block data|not a block entity/);
    H.check('EE eşyası yere kondu: zombi', nbt && /minecraft:zombie/.test(nbt), nbt && nbt.slice(0, 260));
    H.check('EE eşyası yere kondu: player_placed', nbt && /player_placed/.test(nbt));
  }
  ali.quit(); await H.sleep(500);
  await H.stopServer();
  process.exit(H.summary() ? 1 : 0);
})().catch(async e => { console.error(e); await H.stopServer(); process.exit(2); });
