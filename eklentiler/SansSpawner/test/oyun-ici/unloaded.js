// İzole ve boş bir Paper dünyasında, varsayılan ayarlar ve tek botla çalışır.
const fs = require('fs');
const path = require('path');
const H = require('./harness');
const srv = process.env.SRV;
const pos = new H.Vec3(0, -60, 2);
const audit = path.join(srv, 'plugins/SansSpawner/logs/spawner-transactions.log');
const rows = () => fs.existsSync(audit) ? fs.readFileSync(audit, 'utf8').trim().split(/\r?\n/).filter(Boolean) : [];
const count = b => b.inventory.items().filter(i => i.name === 'spawner').reduce((n, i) => n + i.count, 0);

async function balance() {
  const line = await H.cmdWait('balance Ali', /Balance of Ali: \$/);
  if (!line) throw new Error('Bakiye okunamadı');
  return Number(line.split('$').pop().replace(/,/g, ''));
}

async function openMenu(bot) {
  bot.setControlState('sneak', true);
  await H.sleep(300);
  const menu = new Promise(resolve => {
    bot.once('windowOpen', resolve);
    setTimeout(() => resolve(null), 3000);
  });
  await bot.lookAt(pos.offset(0.5, 0.5, 0.5), true);
  await bot.activateBlock(bot.blockAt(pos));
  const w = await menu;
  bot.setControlState('sneak', false);
  if (!w || w.inventoryStart !== 45) throw new Error('Onay menüsü açılmadı');
  return w;
}

async function unloaded() {
  return !!await H.cmdWait('minecraft:execute in minecraft:overworld unless loaded 0 -60 2 run minecraft:say LAB_EMPTY',
    /\[Server\] LAB_EMPTY/, 600);
}

(async () => {
  const props = fs.readFileSync(path.join(srv, 'server.properties'), 'utf8');
  if (!/^server-ip=127\.0\.0\.1$/m.test(props) || !/^level-name=world$/m.test(props) ||
      fs.existsSync(path.join(srv, 'world')) || fs.existsSync(audit)) throw new Error('Temiz yerel sunucu gerekli');
  await H.startServer();
  const bot = await H.joinBot('Ali');
  H.cmd('deop Ali');
  H.cmd('gamemode survival Ali');
  H.cmd('eco set Ali 100000');
  H.cmd('minecraft:tp Ali 0.5 -60 0.5 0 0');
  await H.sleep(1500);
  H.cmd('minecraft:setblock 0 -60 2 minecraft:spawner{SpawnData:{entity:{id:"minecraft:zombie"}}}');
  await H.sleep(600);
  const menu = await openMenu(bot);
  const away = H.lines.length;
  H.cmd('minecraft:tp Ali 512.5 -60 512.5');
  const event = await H.waitLine(/\[ChunkProbe\] UNLOAD/, 45000, away);
  if (!event || !await unloaded()) throw new Error('Bölge boşaltma doğrulanamadı, ChunkProbe ve dünya ayarlarını kontrol edin');
  if (bot.currentWindow !== menu || bot.entity.position.distanceTo(pos) < 500) throw new Error('Uzakta aynı menü açık değil');
  H.check('Onay öncesi bakiye ve kayıt', await balance() === 100000 && rows().length === 0);
  const before = H.lines.length;
  const from = bot.chatLog.length;
  await bot.clickWindow(31, 0, 0);
  await H.sleep(800);
  H.check('Uzak onay reddedildi ve menü kapandı', !bot.currentWindow && /çok uzaksınız/.test(bot.chatLog.slice(from).join(' ')));
  const empty = await unloaded();
  H.check('Uzak onay bölgeyi geçici olarak bile yüklemedi', empty &&
    !H.lines.slice(before).some(l => l.includes('[ChunkProbe] LOAD')));
  H.check('Ücret, kayıt ve ödül yok', await balance() === 100000 && rows().length === 0 && count(bot) === 0);
  const back = H.lines.length;
  H.cmd('minecraft:tp Ali 0.5 -60 0.5 0 0');
  await H.sleep(1800);
  H.check('Dönüşte blok yerinde ve yükleme gözlendi', bot.blockAt(pos)?.name === 'spawner' &&
    H.lines.slice(back).some(l => l.includes('[ChunkProbe] LOAD')));
  await openMenu(bot);
  await bot.clickWindow(31, 0, 0);
  await H.sleep(1200);
  const saved = rows();
  H.check('Yeni onayda tek işlem ve ücret', saved.length === 1 && /\| (SUCCESS|FAIL_DESTROY)$/.test(saved[0]) &&
    await balance() === 95000);
  H.check('Yeni onayda blok ve ödül kayda uyuyor', bot.blockAt(pos)?.name === 'air' &&
    saved.length === 1 && count(bot) === Number(saved[0].endsWith(' | SUCCESS')));
  bot.quit(); await H.sleep(500);
  await H.stopServer();
  process.exit(H.summary() ? 1 : 0);
})().catch(async e => { console.error(e); await H.stopServer(); process.exit(2); });
