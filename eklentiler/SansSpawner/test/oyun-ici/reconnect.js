// Yalnızca boş, yerel test dünyasında, varsayılan Şans Spawner ayarlarıyla çalıştırın.
// Botlar yeniden bağlandığında bakiye, işlem kaydı, eşya ve blok birlikte doğrulanır.
const fs = require('fs');
const path = require('path');
const H = require('./harness');
const pos = new H.Vec3(0, -60, 2);
const dir = path.join(process.env.SRV, 'plugins/SansSpawner');
const audit = path.join(dir, 'logs/spawner-transactions.log');
const CONFIRM = 31;
const records = () => fs.existsSync(audit) ? fs.readFileSync(audit, 'utf8').split(/\r?\n/).filter(Boolean) : [];
const items = bot => bot.inventory.items().filter(i => i.name === 'spawner').reduce((n, i) => n + i.count, 0);

async function join(name) {
  const bot = await H.joinBot(name);
  H.cmd(`minecraft:tp ${name} ${name === 'Ali' ? 0.5 : 1.5} -60 0.5 0 0`);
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
  return w;
}

// İlk renkli bölmeyi bekle. Sabit bir gecikme, animasyon bitince çıkışa yol açabilir.
async function meter(bot, window, complete) {
  const end = Date.now() + 4000;
  while (Date.now() < end && bot.currentWindow === window) {
    const count = window.slots.slice(19, 26).filter(it => /^(lime|red)_stained_glass_pane$/.test(it?.name)).length;
    if (count === 7 && !complete) throw new Error('Gösterge tamamlanmadan çıkış yapılamadı');
    if (complete ? count === 7 : count > 0) return count;
    await H.sleep(10);
  }
  throw new Error(bot.username + ' göstergesi beklenen aşamaya ulaşmadı');
}

async function reconnect(bot) {
  const from = H.lines.length;
  if (process.env.ABRUPT === '1') bot._client.socket.destroy();
  else bot.quit();
  if (!await H.waitLine(new RegExp(bot.username + ' left the game'), 5000, from)) {
    throw new Error('Sunucu çıkışı doğrulamadı');
  }
  return join(bot.username);
}

async function spawn() {
  H.cmd('setblock 0 -60 2 minecraft:spawner{SpawnData:{entity:{id:"minecraft:zombie"}}}');
  await H.sleep(500);
}

async function verify(label, bots, before, start, required) {
  const rows = records().slice(start);
  H.check(label + ' işlem sayısı', rows.length === required, rows.length);
  const [line = ''] = rows;
  const paid = line.split(' | ')[2];
  const win = line.endsWith(' | SUCCESS');
  if (required) {
    H.check(label + ' işlem ve bedel', bots.some(b => b.username === paid) &&
      line.includes(' | ZOMBIE | cost=5000.00 | ') && (win || line.endsWith(' | FAIL_DESTROY')), line);
  }
  for (const bot of bots) {
    const owner = bot.username === paid;
    const [money, count] = before[bot.username];
    H.check(label + ' ' + bot.username + ' bakiye', await balance(bot) === money - (owner ? 5000 : 0));
    H.check(label + ' ' + bot.username + ' eşya', items(bot) === count + (owner && win ? 1 : 0));
  }
  H.check(label + ' blok', bots[0].blockAt(pos).name === (required ? 'air' : 'spawner'));
}

(async () => {
  const props = fs.readFileSync(path.join(process.env.SRV, 'server.properties'), 'utf8');
  if (!/^server-ip=127\.0\.0\.1$/m.test(props) || !/^level-name=world$/m.test(props) ||
      fs.existsSync(path.join(process.env.SRV, 'world')) || fs.existsSync(dir)) {
    throw new Error('Temiz yerel sunucu gerekli');
  }
  await H.startServer();
  let ali = await join('Ali'), veli = await join('Veli');
  for (const bot of [ali, veli]) {
    H.cmd('deop ' + bot.username);
    H.cmd('gamemode survival ' + bot.username);
    H.cmd('eco set ' + bot.username + ' 100000');
  }
  await spawn();
  const before = { Ali: [100000, 0], Veli: [100000, 0] };
  const start = records().length;
  await open(ali);
  ali = await reconnect(ali);
  await verify('Onaysız çıkış', [ali], before, start, 0);

  // Bir oyuncunun çıkışı diğer oyuncunun aynı bloktaki animasyonunu durdurmamalı.
  const [first, other] = await Promise.all([open(ali), open(veli)]);
  const filled = await meter(ali, first, false);
  ali = await reconnect(ali);
  H.check('Yarım göstergeden sonra eski menü açılmadı', !ali.currentWindow, filled + '/7');
  await meter(veli, other, true);
  await veli.clickWindow(40, 0, 0);
  await H.sleep(300);
  H.check('İkinci oyuncu tamamlanan menüden vazgeçti', !veli.currentWindow);
  await verify('Animasyon sırasında çıkış', [ali, veli], before, start, 0);

  await Promise.all([open(ali), open(veli)]);
  const from = [ali.chatLog.length, veli.chatLog.length];
  await Promise.all([ali.clickWindow(CONFIRM, 0, 0), veli.clickWindow(CONFIRM, 0, 0)]);
  await H.sleep(600);
  H.check('Diğer onay reddedildi', [ali, veli].filter((b, i) =>
    b.chatLog.slice(from[i]).some(s => /artık yerinde değil/.test(s))).length === 1);
  [ali, veli] = await Promise.all([reconnect(ali), reconnect(veli)]);
  await verify('Eş zamanlı onay ve yeniden giriş', [ali, veli], before, start, 1);

  await spawn();
  const next = records().length;
  const state = { Ali: [await balance(ali), items(ali)] };
  await open(ali);
  await ali.clickWindow(CONFIRM, 0, 0);
  ali = await reconnect(ali);
  // Çıkış paketi önce işlenirse hiçbir etki olmamalı. Aksi durumda tek işlem kalmalı.
  const consumed = ali.blockAt(pos).name === 'air';
  await verify('Onayla birlikte çıkış', [ali], state, next, consumed ? 1 : 0);
  ali.quit();
  veli.quit();
  await H.sleep(500);
  await H.stopServer();
  process.exit(H.summary() ? 1 : 0);
})().catch(async e => { console.error(e); await H.stopServer(); process.exit(2); });
