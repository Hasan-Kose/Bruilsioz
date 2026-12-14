// 60 türün hepsi yükleniyor mu, yeni türlerde menü açılıyor ve satın alınıyor mu?
const H = require('./harness');
const { Vec3 } = H;
(async () => {
  await H.startServer();
  const warn = H.lines.filter(l => /geçerli bir EntityType değil|cost eksik/.test(l));
  H.check('config uyarısız yüklendi', warn.length === 0, warn.join(' | '));
  H.cmd('gamerule doMobSpawning false'); H.cmd('gamerule spawnerBlocksWork false');
  const ali = await H.joinBot('Ali');
  await H.sleep(1000);
  H.cmd('gamemode survival Ali'); H.cmd('op Ali'); H.cmd('eco set Ali 1000000');
  H.cmd('minecraft:tp Ali 0.5 -60 0.5 0 30');
  await H.sleep(800);
  for (const mob of ['creeper', 'wither_skeleton', 'cow', 'axolotl', 'parched', 'camel_husk']) {
    H.cmd('setblock 0 -60 2 minecraft:air');
    H.cmd(`setblock 0 -60 2 minecraft:spawner{SpawnData:{entity:{id:"minecraft:${mob}"}}}`);
    await H.sleep(600);
    ali.setControlState('sneak', true); await H.sleep(300);
    const win = new Promise(r => { ali.once('windowOpen', r); setTimeout(() => r(null), 3000); });
    await ali.activateBlock(ali.blockAt(new Vec3(0, -60, 2))).catch(() => {});
    const w = await win;
    ali.setControlState('sneak', false);
    H.check(`${mob}: menü açıldı`, !!w);
    if (!w) continue;
    const from = ali.chatLog.length;
    await ali.clickWindow(11, 0, 0).catch(() => {});
    await H.sleep(900);
    const out = ali.chatLog.slice(from).join(' || ');
    H.check(`${mob}: satın alındı (OP bypass)`, /yaver gitti/.test(out), out);
  }
  const it = ali.inventory.items().filter(i => i.name === 'spawner').map(i => { const n = H.itemName(i); return JSON.stringify(n).slice(0, 160); });
  console.log('eşyalar:', it.join(' | '));
  H.check('6 spawner eşyası', it.length === 6, it.length);
  const nm = await H.cmdWait('data get entity Ali Inventory[0].components', /has the following entity data/);
  console.log('isim:', nm && nm.slice(0, 400));
  ali.quit(); await H.sleep(500);
  await H.stopServer();
  process.exit(H.summary() ? 1 : 0);
})().catch(async e => { console.error(e); await H.stopServer(); process.exit(2); });
