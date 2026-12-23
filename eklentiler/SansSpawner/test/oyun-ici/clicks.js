const fs = require('fs');
const path = require('path');
const H = require('./harness');
const pos = new H.Vec3(0, -60, 2);
const audit = path.join(process.env.SRV, 'plugins/SansSpawner/logs/spawner-transactions.log');
const CONFIRM = 31;
const records = () => fs.existsSync(audit) ? fs.readFileSync(audit, 'utf8').split(/\r?\n/).filter(Boolean) : [];
const items = bot => bot.inventory.items().filter(i => i.name === 'spawner').reduce((n, i) => n + i.count, 0);

async function join(name) {
  const bot = await H.joinBot(name);
  H.cmd(`minecraft:tp ${name} 0.5 -60 0.5 0 0`);
  await H.sleep(1000);
  return bot;
}

async function balance(bot) {
  const line = await H.cmdWait('balance ' + bot.username, /\$[\d,.]+/);
  if (!line) throw new Error('Bakiye okunamadı');
  return Number(line.match(/\$([\d,.]+)/)[1].replace(/,/g, ''));
}

async function open(bot) {
  bot.setControlState('sneak', true);
  await H.sleep(300);
  const win = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Onay menüsü açılmadı')), 3000);
    bot.once('windowOpen', w => { clearTimeout(timer); resolve(w); });
  });
  await bot.lookAt(pos.offset(0.5, 0.5, 0.5), true);
  await bot.activateBlock(bot.blockAt(pos));
  const w = await win;
  bot.setControlState('sneak', false);
  if (w.inventoryStart !== 45 || !w.slots[CONFIRM]) throw new Error('Beklenmeyen menü');
}

async function spawn() {
  H.cmd('setblock 0 -60 2 minecraft:spawner{SpawnData:{entity:{id:"minecraft:zombie"}}}');
  await H.sleep(500);
}

(async () => {
  const props = fs.readFileSync(path.join(process.env.SRV, 'server.properties'), 'utf8');
  if (!/^server-ip=127\.0\.0\.1$/m.test(props) || records().length ||
      fs.existsSync(path.join(process.env.SRV, 'world'))) {
    throw new Error('Yalnızca 127.0.0.1 üzerinde boş bir test sunucusu kullanın');
  }
  await H.startServer();
  const ali = await join('Ali');
  H.cmd('gamemode survival Ali'); H.cmd('deop Ali'); H.cmd('eco set Ali 100000');
  await spawn();
  for (const [label, button, mode] of [
    ['Sağ tık', 1, 0], ['Shift + sol', 0, 1], ['Shift + sağ', 1, 1],
    ['Sayı tuşu', 2, 2], ['Q', 0, 4], ['Ctrl + Q', 1, 4],
  ]) {
    if (ali.blockAt(pos).name !== 'spawner') await spawn();
    const money = await balance(ali), count = items(ali), log = records().length;
    await open(ali);
    const w = ali.currentWindow;
    await H.sleep(300);
    await ali.clickWindow(CONFIRM, button, mode);
    await H.sleep(550);
    H.check(label + ' menüyü kapatmadı', ali.currentWindow === w);
    H.check(label + ' ücret veya işlem yok', await balance(ali) === money && records().length === log);
    H.check(label + ' blok ve eşya korundu', ali.blockAt(pos).name === 'spawner' && items(ali) === count);
    if (ali.currentWindow) ali.closeWindow(ali.currentWindow);
    await H.sleep(200);
  }
  if (ali.blockAt(pos).name !== 'spawner') await spawn();
  const meterSlots = [];
  const trackMeter = ({ windowId, slot }) => {
    if (windowId === ali.currentWindow?.id && slot >= 19 && slot <= 25) meterSlots.push(slot);
  };
  ali._client.on('set_slot', trackMeter);
  try {
    await open(ali);
    await H.sleep(1100);
  } finally {
    ali._client.off('set_slot', trackMeter);
  }
  H.check('Gösterge her yuvayı sırayla bir kez güncelledi',
    meterSlots.join(',') === '19,20,21,22,23,24,25', meterSlots.join(','));
  const w = ali.currentWindow;
  const lore = i => w.slots[i].customLore.map(H.text).join(' ');
  H.check('Bilgi, onay ve vazgeç yuvaları', w.slots[4].name === 'spawner' &&
    w.slots[31].name === 'lime_concrete' && w.slots[40].name === 'barrier');
  H.check('İki kartta sol tık yönergesi', lore(31).includes('sol tıklayın') && lore(40).includes('sol tıklayın'));
  H.check('Gösterge soldan sağa doldu', w.slots.slice(19, 26).every((s, i) =>
    s.name === (i < 5 ? 'lime_stained_glass_pane' : 'red_stained_glass_pane')));
  const before = await balance(ali);
  await ali.clickWindow(40, 1, 0); await H.sleep(400);
  H.check('Vazgeç sağ tıkta çalışmadı', ali.currentWindow === w);
  if (!ali.currentWindow) await open(ali);
  const from = ali.chatLog.length;
  await ali.clickWindow(40, 0, 0); await H.sleep(500);
  H.check('Vazgeç sol tıkta ücretsiz kapattı', !ali.currentWindow && await balance(ali) === before &&
    ali.chatLog.slice(from).join(' ').includes('İşlem iptal edildi'));
  await open(ali);
  const start = records().length;
  await ali.clickWindow(CONFIRM, 1, 0);
  await H.sleep(350);
  if (!ali.currentWindow) throw new Error('Sağ tık onayı tüketti');
  await ali.clickWindow(CONFIRM, 0, 0);
  await H.sleep(1000);
  H.check('Sol tıkta tek ücret ve tek işlem', await balance(ali) === before - 5000 && records().length === start + 1);
  H.check('Onay tamamlandı', !ali.currentWindow && ali.blockAt(pos).name === 'air');
  ali.quit(); await H.sleep(500);
  await H.stopServer();
  process.exit(H.summary() ? 1 : 0);
})().catch(async e => { console.error(e); await H.stopServer(); process.exit(2); });
