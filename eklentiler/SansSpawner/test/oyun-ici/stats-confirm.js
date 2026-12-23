// Yerel ve boş bir Paper dünyasında, varsayılan bedel ve şanslarla çalışır.
const fs = require('fs');
const path = require('path');
const H = require('./harness');
const srv = process.env.SRV;
const dir = path.join(srv, 'plugins/SansSpawner');
const audit = path.join(dir, 'logs/spawner-transactions.log');
const rows = () => fs.existsSync(audit) ? fs.readFileSync(audit, 'utf8').split(/\r?\n/).filter(Boolean) : [];
const pos = new H.Vec3(0, -60, 2);
const items = bot => bot.inventory.items().filter(i => i.name === 'spawner').reduce((n, i) => n + i.count, 0);

async function waitFor(read, error) {
  const end = Date.now() + 15000;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() >= end) throw new Error(error);
    await H.sleep(100);
  }
}

async function balance(bot) {
  const line = await H.cmdWait('balance ' + bot.username, /Balance of (Ali|Veli): \$[\d,.]+/, 15000);
  if (!line?.includes('Balance of ' + bot.username + ':')) throw new Error('Bakiye okunamadı');
  return Number(line.split('$').pop().replace(/,/g, ''));
}

async function spawn(bots, at) {
  H.cmd('minecraft:setblock ' + at.toArray().join(' ') + ' minecraft:spawner{SpawnData:{entity:{id:"minecraft:zombie"}}}');
  await waitFor(() => bots.every(b => b.blockAt(at)?.name === 'spawner'), 'Spawner görünmüyor');
}

async function open(bot, at) {
  bot.setQuickBarSlot(8);
  bot.setControlState('sneak', true);
  try {
    await H.sleep(350);
    await bot.lookAt(at.offset(0.5, 0.5, 0.5), true);
    await bot.activateBlock(bot.blockAt(at));
    return await waitFor(() => {
      const w = bot.currentWindow;
      return w?.inventoryStart === 45 && w.slots[31] && w;
    }, 'Onay menüsü açılmadı');
  } finally {
    bot.setControlState('sneak', false);
  }
}

async function choose(bot, slot, message) {
  const from = bot.chatLog.length;
  await bot.clickWindow(slot, 0, 0);
  await waitFor(() => !bot.currentWindow, 'Menü kapanmadı');
  if (message && !await H.waitChat(bot, message, 5000, from)) {
    throw new Error('Beklenen mesaj gelmedi ' + message);
  }
}

async function access(allow) {
  const ok = await H.cmdWait('lp user Ali permission set sansspawner.use ' + allow,
    new RegExp('Set sansspawner\\.use to ' + allow + ' for ali', 'i'), 10000);
  if (!ok) throw new Error('Yetki değişimi doğrulanamadı');
}

async function rankBonus(enabled) {
  const ok = await H.cmdWait('lp user Ali permission set sansspawner.bonus.5 ' + enabled,
    new RegExp('Set sansspawner\\.bonus\\.5 to ' + enabled + ' for ali', 'i'), 10000);
  if (!ok) throw new Error('Rütbe izni değiştirilemedi');
}

async function quote(bot, chance) {
  const menu = await open(bot, pos);
  await waitFor(() => menu.slots.slice(0, 45).some(slot =>
    slot?.customLore?.some(line => H.text(line).includes('Bu denemede kazanma payı %' + chance + '.'))),
    'Beklenen şans menüye yansımadı: %' + chance);
  return menu;
}

const fields = ['attempts', 'successes', 'rate', 'spent', 'spent_raw'];
const empty = '0|0|0|0|0.00';

async function counters(stage, paid = empty) {
  for (const [player, expected] of [['Ali', paid], ['Veli', empty]]) {
    const query = ['', 'server_'].map(prefix =>
      fields.map(k => '%sansspawner_' + prefix + k + '%').join('|')).join('/');
    const tag = 'SS_' + player + '=';
    const line = await H.cmdWait('papi parse ' + player + ' ' + tag + query, new RegExp('INFO\\]: ' + tag), 10000);
    if (!line) throw new Error('PlaceholderAPI yanıt vermedi');
    const [personal, total] = line.split(tag).pop().trim().split('/');
    H.check(stage + ' / ' + player, personal === expected, personal);
    H.check(stage + ' / ' + player + ' üzerinden sunucu', total === paid, total);
  }
}

(async () => {
  const props = fs.readFileSync(path.join(srv, 'server.properties'), 'utf8');
  if (!/^server-ip=127\.0\.0\.1$/m.test(props) || !/^level-name=world$/m.test(props) ||
      fs.existsSync(path.join(srv, 'world')) || fs.existsSync(dir)) throw new Error('Temiz yerel sunucu gerekli');
  await H.startServer();
  const ali = await H.joinBot('Ali'), veli = await H.joinBot('Veli');
  const bots = [ali, veli];
  for (const bot of bots) {
    H.cmd('deop ' + bot.username);
    H.cmd('minecraft:gamemode survival ' + bot.username);
    H.cmd('minecraft:tp ' + bot.username + (bot === ali ? ' 0.5' : ' 1.5') + ' -60 0.5 0 0');
    H.cmd('eco set ' + bot.username + ' 100000');
  }
  await spawn(bots, pos);
  await counters('Başlangıç');
  await open(ali, pos);
  await choose(ali, 40, /İşlem iptal edildi/);
  await counters('Vazgeç');
  await open(ali, pos);
  await access(false);
  await choose(ali, 31, /yetkiniz yok/);
  await access(true);
  await counters('Yetki kaybı');
  H.check('İptal ve yetki reddinde kayıt ve ücret yok', !rows().length && await balance(ali) === 100000);

  // Kullanım izni sürerken yalnızca rütbe bonusu kalkar. Eski teklifle ücret alınmamalı.
  await rankBonus(true);
  const boosted = await quote(ali, 70);
  await rankBonus(false);
  if (ali.currentWindow !== boosted) throw new Error('Bonuslu teklif açık kalmadı');
  await choose(ali, 31, /Bedel ya da şans değişti/);
  H.check('Bonus kaybında kayıt, ücret veya ödül yok, blok yerinde',
    !rows().length && await balance(ali) === 100000 && items(ali) === 0 &&
    ali.blockAt(pos).name === 'spawner');
  await counters('Rütbe bonusu kaybı');

  await quote(ali, 65);
  H.cmd('eco set Ali 100');
  if (await balance(ali) !== 100) throw new Error('Test bakiyesi ayarlanamadı');
  await choose(ali, 31);
  await waitFor(() => rows().length, 'Ret kaydedilmedi');
  H.check('Tek ödeme reddi', rows().length === 1 && rows()[0].includes(' | Ali | ') && rows()[0].endsWith(' | NO_MONEY'));
  H.check('Blok ve bakiye korundu, eşya verilmedi', ali.blockAt(pos).name === 'spawner' &&
    await balance(ali) === 100 && items(ali) === 0);
  await counters('Yetersiz bakiye');

  H.cmd('eco set Ali 100000');
  if (await balance(ali) !== 100000) throw new Error('Bakiye geri yüklenemedi');
  const old = await open(veli, pos);
  await open(ali, pos);
  await choose(ali, 31);
  const result = await waitFor(() => rows()[1], 'Ücretli işlem kaydedilmedi');
  if (!result.includes(' | Ali | ') || !result.includes(' | ZOMBIE | cost=5000.00 | ') ||
      !/ \| (SUCCESS|FAIL_DESTROY)$/.test(result)) throw new Error('Beklenmeyen işlem ' + result);
  const win = result.endsWith(' | SUCCESS');
  const paid = win ? '1|1|100|5.000|5000.00' : '1|0|0|5.000|5000.00';
  await counters('Ücretli deneme', paid);
  if (veli.currentWindow !== old) throw new Error('İkinci menü açık kalmadı');
  await choose(veli, 31, /artık yerinde değil/);
  await counters('Eski onay', paid);
  H.check('Tek ücret ve sonuca uygun teslim', await balance(ali) === 95000 &&
    await balance(veli) === 100000 && items(ali) === Number(win) && items(veli) === 0);

  await spawn(bots, pos);
  await open(ali, pos);
  await choose(ali, 40, /İşlem iptal edildi/);
  await counters('Ücretli deneme sonrası iptal', paid);
  H.check('Yalnızca ret ve tek ücretli işlem kaydı', rows().length === 2 && await balance(ali) === 95000);
  for (const bot of bots) bot.quit();
  await H.stopServer();
  await H.startServer();
  const a = await H.joinBot('Ali'), v = await H.joinBot('Veli');
  await counters('Yeniden başlatma', paid);
  H.check('Bakiye ve işlem geçmişi kalıcı', await balance(a) === 95000 && await balance(v) === 100000 &&
    rows().length === 2 && rows()[1] === result);
  a.quit();
  v.quit();
  await H.stopServer();
  process.exit(H.summary() ? 1 : 0);
})().catch(async e => { console.error(e); await H.stopServer(); process.exit(2); });
