// ExcellentEnchants Silk Spawner ile etkileşim.
const H = require('./harness');
const { Vec3 } = H;
const count = b => b.inventory.items().filter(i => i.name === 'spawner').reduce((a, i) => a + i.count, 0);
const nearDrops = b => Object.values(b.entities).filter(e => e.name === 'item' && e.position.distanceTo(b.entity.position) < 6).length;
(async () => {
  // Temiz test sunucusunda EE_MODE=dual iki büyüyü, EE_MODE=fallback ise
  // Silk Spawner tetiklenmediğinde İpeksi Dokunuş ile geri almayı sınar.
  // EE_NO_DROP=1 ile aynı senaryoyu doğal bloğun eşyasız kırıldığı modda çalıştır.
  // EE_OWNER_ONLY=1 ile ikinci bot, sahibinden önce spawner'ı almayı dener.
  const ownerOnly = process.env.EE_OWNER_ONLY === '1';
  const noDrop = process.env.EE_NO_DROP === '1';
  const mode = process.env.EE_MODE || 'single';
  if (!['single', 'dual', 'fallback'].includes(mode)) throw new Error('Geçersiz EE_MODE');
  const dual = mode !== 'single';
  const chance = mode === 'fallback' ? '0.0' : '100.0';
  await H.startServer(); await H.stopServer();
  const fs = require('fs'), path = require('path');
  if (noDrop || ownerOnly) {
    const cfg = path.join(process.env.SRV, 'plugins/SansSpawner/config.yml');
    const original = fs.readFileSync(cfg, 'utf8');
    let updated = original;
    if (noDrop) {
      if (!updated.includes('natural-break-mode: "CANCEL"')) throw new Error('Temiz CANCEL yapılandırması bekleniyor');
      updated = updated.replace('natural-break-mode: "CANCEL"', 'natural-break-mode: "NO_DROP"');
    }
    if (ownerOnly) {
      if (!updated.includes('owner-only: false')) throw new Error('Temiz owner-only ayarı bekleniyor');
      updated = updated.replace('owner-only: false', 'owner-only: true');
    }
    fs.writeFileSync(cfg, updated);
  }
  const ef = path.join(process.env.SRV, 'plugins/ExcellentEnchants/enchants/silk_spawner.yml');
  const config = fs.readFileSync(ef, 'utf8');
  const trigger = /(Trigger_Chance:\r?\n\s+Base: )[\d.]+(\r?\n\s+Per_Level: )[\d.]+/;
  if (!trigger.test(config)) throw new Error('Silk Spawner tetiklenme ayarı bulunamadı');
  fs.writeFileSync(ef, config.replace(trigger, (_, base, perLevel) => base + chance + perLevel + '0.0'));
  await H.startServer();
  H.cmd('gamerule doMobSpawning false'); H.cmd('gamerule spawnerBlocksWork false');
  const ali = await H.joinBot('Ali');
  await H.sleep(1000);
  H.cmd('deop Ali'); H.cmd('gamemode survival Ali'); H.cmd('clear Ali');
  H.cmd('tp Ali 0.5 -60 0.5 0 0');
  const enchants = dual ? '"excellentenchants:silk_spawner":1,"minecraft:silk_touch":1' : '"excellentenchants:silk_spawner":1';
  await H.cmdWait('minecraft:give Ali minecraft:diamond_pickaxe[enchantments={' + enchants + '}]', /Gave|Unknown|rror|Expected/);
  await H.sleep(800);
  const pick = ali.inventory.items().find(i => i.name === 'diamond_pickaxe');
  await ali.equip(pick, 'hand');
  const held = await H.cmdWait('data get entity Ali SelectedItem', /has the following entity data/);
  H.check('Kazmadaki büyüler doğru (' + mode + ')', held && held.includes('excellentenchants:silk_spawner') &&
    held.includes('minecraft:silk_touch') === dual);

  // 1) Doğal spawner + EE Silk Spawner
  H.cmd('setblock 0 -60 2 minecraft:spawner{SpawnData:{entity:{id:"minecraft:blaze"}}}'); await H.sleep(800);
  const p = new Vec3(0, -60, 2);
  const wp = new Promise(r => { ali.once('windowOpen', r); setTimeout(() => r(null), 5000); });
  ali.dig(ali.blockAt(p)).catch(() => {});
  const w = await wp;
  if (w) ali.closeWindow(w);
  await H.sleep(1500);
  if (noDrop) {
    H.check('NO_DROP doğal: menü açılmadı', !w);
    H.check('NO_DROP doğal: blok kırıldı', ali.blockAt(p).name === 'air', ali.blockAt(p).name);
  } else {
    H.check('EE doğal: blok yerinde', ali.blockAt(p).name === 'spawner', ali.blockAt(p).name);
  }
  H.check('EE doğal: yerde eşya yok', nearDrops(ali) === 0, nearDrops(ali));
  H.check('EE doğal: envanterde spawner yok', count(ali) === 0);

  // 2) Oyuncunun yerleştirdiği spawner, iki büyü birlikteyken de tek eşya vermeli.
  H.cmd('sansspawner give Ali ZOMBIE 1'); await H.sleep(800);
  H.cmd('setblock 3 -61 0 minecraft:stone'); await H.sleep(300);
  const sp = ali.inventory.items().find(i => i.name === 'spawner');
  await ali.equip(sp, 'hand');
  await ali.placeBlock(ali.blockAt(new Vec3(3, -61, 0)), new Vec3(0, 1, 0)).catch(() => {});
  await H.sleep(500);
  await ali.equip(ali.inventory.items().find(i => i.name === 'diamond_pickaxe'), 'hand');
  if (ownerOnly) {
    const target = new Vec3(3, -60, 0);
    const veli = await H.joinBot('Veli');
    await H.sleep(1000);
    H.cmd('deop Veli'); H.cmd('minecraft:gamemode survival Veli'); H.cmd('minecraft:clear Veli');
    H.cmd('minecraft:tp Veli 3.5 -60 -1.5 0 0');
    await H.cmdWait('minecraft:give Veli minecraft:diamond_pickaxe[enchantments={' + enchants + '}]', /Gave/);
    await H.sleep(1000);
    await veli.equip(veli.inventory.items().find(i => i.name === 'diamond_pickaxe'), 'hand');
    const tool = await H.cmdWait('data get entity Veli SelectedItem', /has the following entity data/);
    H.check('İkinci bot Silk Spawner kullanıyor', tool && tool.includes('excellentenchants:silk_spawner'));
    const from = veli.chatLog.length;
    veli.dig(veli.blockAt(target)).catch(() => {});
    const denied = await H.waitChat(veli, /Bu spawner size ait değil/, 6000, from);
    await H.sleep(800);
    H.check('Sahip olmayan oyuncunun isteği reddedildi', denied);
    H.check('Başkasının spawnerı yerinde kaldı', ali.blockAt(target).name === 'spawner');
    H.check('Yetkisiz denemede eşya çıkmadı', nearDrops(veli) === 0 && count(veli) === 0 && count(ali) === 0);
    veli.quit(); await H.sleep(500);
    if (ali.blockAt(target).name !== 'spawner') {
      ali.quit(); await H.stopServer(); process.exit(1);
    }
  }
  await ali.dig(ali.blockAt(new Vec3(3, -60, 0))).catch(e => console.log('dig', e.message));
  await H.sleep(1000);
  H.cmd('tp Ali 3.5 -60 0.5'); await H.sleep(1500);
  H.check('EE oyuncu spawnerı: blok kırıldı', ali.blockAt(new Vec3(3, -60, 0)).name === 'air');
  H.check('EE oyuncu spawnerı: yerde fazladan eşya yok', nearDrops(ali) === 0);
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
