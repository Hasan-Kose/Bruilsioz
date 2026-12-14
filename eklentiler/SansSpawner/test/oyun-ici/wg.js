// WorldGuard bölgesinde üye olmayan oyuncu: şans menüsü açılmamalı, kırma da işlememeli.
const H = require('./harness');
const { Vec3 } = H;
async function openMenu(bot, p) {
  bot.setControlState('sneak', true); await H.sleep(300);
  const win = new Promise(r => { bot.once('windowOpen', r); setTimeout(() => r(null), 2500); });
  await bot.lookAt(p.offset(0.5, 0.5, 0.5), true);
  await bot.activateBlock(bot.blockAt(p)).catch(() => {});
  const w = await win; bot.setControlState('sneak', false); return w;
}
(async () => {
  await H.startServer();
  H.cmd('gamerule doMobSpawning false'); H.cmd('gamerule spawnerBlocksWork false');
  const ali = await H.joinBot('Ali');
  await H.sleep(1000);
  H.cmd('deop Ali'); H.cmd('gamemode survival Ali'); H.cmd('eco set Ali 100000');
  console.log(await H.cmdWait('rg info koruma -w world', /koruma|Region|not found|bulun/i));
  // Bölge içi
  H.cmd('setblock 25 -60 25 minecraft:spawner{SpawnData:{entity:{id:"minecraft:zombie"}}}');
  H.cmd('tp Ali 25.5 -60 23.5 0 0'); await H.sleep(1500);
  const p = new Vec3(25, -60, 25);
  let from = ali.chatLog.length;
  let w = await openMenu(ali, p);
  H.check('WG: bölgede menü açılmadı', !w);
  await H.sleep(500);
  console.log('chat:', ali.chatLog.slice(from).join(' || '));
  if (w) ali.closeWindow(w);
  // kırma
  H.cmd('minecraft:give Ali minecraft:diamond_pickaxe'); await H.sleep(600);
  await ali.equip(ali.inventory.items().find(i => i.name === 'diamond_pickaxe'), 'hand');
  const wp = new Promise(r => { ali.once('windowOpen', r); setTimeout(() => r(null), 5000); });
  from = ali.chatLog.length;
  ali.dig(ali.blockAt(p)).catch(() => {});
  w = await wp;
  H.check('WG: kırma menü açmadı', !w);
  await H.sleep(300);
  H.check('WG: spawner yerinde', ali.blockAt(p).name === 'spawner');
  console.log('chat:', ali.chatLog.slice(from).join(' || '));
  // Bölge dışı kontrol
  H.cmd('setblock 0 -60 2 minecraft:spawner{SpawnData:{entity:{id:"minecraft:zombie"}}}');
  H.cmd('tp Ali 0.5 -60 0.5 0 0'); await H.sleep(1500);
  ali.setQuickBarSlot(5);
  w = await openMenu(ali, new Vec3(0, -60, 2));
  H.check('WG: bölge dışında menü açıldı', !!w);
  ali.quit(); await H.sleep(500);
  await H.stopServer();
  process.exit(H.summary() ? 1 : 0);
})().catch(async e => { console.error(e); await H.stopServer(); process.exit(2); });
