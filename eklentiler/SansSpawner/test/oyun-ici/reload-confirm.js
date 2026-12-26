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

const cfg = path.join(dir, 'config.yml');
const prompt = /\[AB\].*içinde yine Shift/;

async function click(bot, gui, shift = true) {
  const from = bot.chatLog.length, n = rows().length;
  bot.setQuickBarSlot(8);
  bot.setControlState('sneak', shift);
  try {
    await H.sleep(300);
    await bot.lookAt(pos.offset(0.5, 0.5, 0.5), true);
    await bot.activateBlock(bot.blockAt(pos));
    if (gui) return await waitFor(() => bot.currentWindow?.inventoryStart === 45 &&
      bot.currentWindow.slots[31] && bot.currentWindow, 'Menü açılmadı');
    const offered = () => bot.chatLog.slice(from).some(s => prompt.test(s));
    await waitFor(() => offered() || rows().length > n, 'Teklif ya da işlem bekleniyordu');
    return offered();
  } finally {
    bot.setControlState('sneak', false);
  }
}

async function menuClick(bot, slot) {
  await bot.clickWindow(slot, 0, 0);
  await waitFor(() => !bot.currentWindow, 'Menü kapanmadı');
  await H.sleep(450);
}

(async () => {
  const props = fs.readFileSync(path.join(srv, 'server.properties'), 'utf8');
  if (!/^server-ip=127\.0\.0\.1$/m.test(props) || !/^level-name=world$/m.test(props) ||
      fs.existsSync(path.join(srv, 'world')) || fs.existsSync(dir)) throw new Error('Temiz yerel sunucu gerekli');
  await H.startServer();
  const original = fs.readFileSync(cfg, 'utf8');
  async function reload(mode, seconds = 5, shift = true, fail = 'DESTROY') {
    fs.writeFileSync(cfg, original.replace('confirm-mode: "GUI"', 'confirm-mode: "' + mode + '"')
      .replace('confirm-seconds: 5', 'confirm-seconds: ' + seconds)
      .replace('require-shift-right-click: true', 'require-shift-right-click: ' + shift)
      .replace('fail-mode: "DESTROY"', 'fail-mode: "' + fail + '"'));
    if (!await H.cmdWait('sansspawner reload', /yenilendi/, 15000)) throw new Error('Yükleme başarısız');
  }
  try {
    const bot = await H.joinBot('Ali');
    H.cmd('deop Ali');
    H.cmd('minecraft:gamemode survival Ali');
    H.cmd('minecraft:tp Ali 0.5 -60 0.5 0 0');
    H.cmd('eco set Ali 100000');
    const snapshot = async () => ({money: await balance(bot), n: rows().length, count: items(bot)});
    async function unchanged(label, state) {
      H.check(label + ' ödeme ve işlem yok', await balance(bot) === state.money && rows().length === state.n);
      H.check(label + ' blok ve envanter korundu', bot.blockAt(pos).name === 'spawner' && items(bot) === state.count);
    }
    async function paid(label, state) {
      await H.sleep(550);
      const log = rows().slice(state.n);
      H.check(label + ' tek ödeme', await balance(bot) === state.money - 5000 && log.length === 1 &&
        log[0].includes(' | Ali | ') && log[0].includes(' | cost=5000.00 | '));
      H.check(label + ' sonuç, blok ve eşya tutarlı', bot.blockAt(pos).name === 'air' &&
        /\| (SUCCESS|FAIL_DESTROY)$/.test(log[0]) && items(bot) === state.count + Number(log[0].endsWith(' | SUCCESS')));
    }
    await spawn([bot], pos);
    const initial = await snapshot();
    const menu = await click(bot, true);
    await reload('CLICK_TWICE');
    await H.sleep(400);
    if (bot.currentWindow === menu) await menuClick(bot, 31);
    await unchanged('Menüden çift tıka geçiş', initial);
    if (bot.blockAt(pos).name === 'spawner') {
      H.check('Yeni modda ilk tık teklif verdi', await click(bot, false));
      await click(bot, false);
      await paid('Yeni mod', initial);
    }

    for (const test of ['Mod değişimi ve vazgeçme', 'Süre kısaltma', 'Shift şartını kaldırma', 'Aynı ayarlar']) {
      await reload('CLICK_TWICE');
      await spawn([bot], pos);
      const before = await snapshot(), start = Date.now();
      H.check(test + ' ilk teklif', await click(bot, false));
      const shift = test !== 'Shift şartını kaldırma';
      if (test === 'Mod değişimi ve vazgeçme') {
        await reload('GUI');
        await click(bot, true);
        await menuClick(bot, 40);
        await unchanged('Vazgeç', before);
        await reload('CLICK_TWICE');
      } else if (test === 'Süre kısaltma') {
        await reload('CLICK_TWICE', 2);
        await H.sleep(2200);
      } else {
        await reload('CLICK_TWICE', 5, shift);
      }
      const fresh = await click(bot, false, shift);
      H.check(test + ' beş saniye içinde sınandı', Date.now() - start < 5000, Date.now() - start);
      if (test !== 'Aynı ayarlar') {
        H.check(test + ' yeni teklif', fresh);
        await unchanged(test, before);
        if (fresh) await click(bot, false, shift);
      } else {
        H.check('Değişmeyen teklif geçerli', !fresh);
      }
      await paid(test, before);
    }

    // Aynı moddaki yeniden yükleme mevcut risk denetimini devre dışı bırakmamalı.
    await reload('GUI', 5, true, 'COOLDOWN');
    await spawn([bot], pos);
    const before = await snapshot();
    const waiting = await click(bot, true);
    const info = H.text(waiting.slots[4].customLore);
    const cooldown = H.text(waiting.slots[15].customLore);
    H.check('Teslim uyarısı ve renkten bağımsız risk yönlendirmesi',
      info.includes('Envanter doluysa ödül yere bırakılır.') && info.includes('Başarısızlık kartı') &&
      !info.includes('kırmızı kart'));
    H.check('Bekleme kartı blok, süre ve iadeyi açıklıyor', waiting.slots[15].name === 'clock' &&
      cooldown.includes('blok yerinde kalır.') && cooldown.includes('30 dk boyunca dinlenir.') &&
      cooldown.includes('Ödediğiniz akçe iade edilmez.') && cooldown.includes('(⌛)'));
    await reload('GUI');
    const from = bot.chatLog.length;
    await menuClick(bot, 31);
    H.check('Ağırlaşan koşullar reddedildi', bot.chatLog.slice(from).some(s => s.includes('Başarısızlık koşulları değişti')));
    await unchanged('Risk değişimi', before);
    const destroy = await click(bot, true);
    const risk = H.text(destroy.slots[15].customLore);
    H.check('Kırılma kartı blok kaybını ve iadeyi açıklıyor', destroy.slots[15].name === 'tnt' &&
      risk.includes('spawner yok olur.') && risk.includes('Ödediğiniz akçe iade edilmez. (⚠)') &&
      !risk.includes('dinlenir'));
    await reload('GUI', 2);
    await menuClick(bot, 31);
    await paid('Çift tık süresi menüyü etkilemedi', before);

    // Aynı blok için iki açık pencerenin kapanışı diğer kaydı atlamamalı.
    const veli = await H.joinBot('Veli');
    H.cmd('deop Veli');
    H.cmd('minecraft:gamemode survival Veli');
    H.cmd('minecraft:tp Veli 1.5 -60 0.5 0 0');
    H.cmd('eco set Veli 100000');
    const bots = [bot, veli];
    await spawn(bots, pos);
    const last = await snapshot();

    // Aynı modda yenileme, açık pencereleri veya süren animasyonları iptal etmemeli.
    const windows = await Promise.all(bots.map(b => click(b, true)));
    const meter = w => w.slots.slice(19, 26).map(it => it?.name);
    await waitFor(() => windows.every(w => meter(w)[0] === 'lime_stained_glass_pane'),
      'Göstergeler başlamadı');
    H.check('Yenileme öncesi iki gösterge de yarım', windows.every(w => meter(w)[6] === 'gray_stained_glass_pane'));
    await reload('GUI');
    await waitFor(() => windows.every(w => meter(w)[6] === 'red_stained_glass_pane'),
      'Yenilemeden sonra göstergeler tamamlanmadı');
    H.check('İki pencere de korundu ve zombi göstergeleri tamamlandı', windows.every((w, i) =>
      bots[i].currentWindow === w && meter(w).every((name, j) => name === (j < 5 ? 'lime' : 'red') + '_stained_glass_pane')));
    await Promise.all(bots.map(b => menuClick(b, 40)));
    await unchanged('Yenilemeden sonra vazgeçme', last);

    await Promise.all(bots.map(b => click(b, true)));
    await reload('CLICK_TWICE');
    await H.sleep(500);
    H.check('İki oyuncunun da eski menüsü kapandı', bots.every(b => !b.currentWindow));
    await unchanged('İki menü kapanınca', last);
    for (const b of bots) {
      if (b.currentWindow) await menuClick(b, 40);
    }
    const start = Date.now();
    const first = await Promise.all(bots.map(b => click(b, false)));
    await reload('CLICK_TWICE', 5, false);
    const next = await Promise.all(bots.map(b => click(b, false, false)));
    H.check('İki oyuncuya da yeni teklif verildi', first.every(Boolean) && next.every(Boolean) &&
      Date.now() - start < 5000);
    await unchanged('İki oyuncunun Shift şartı değişince', last);
    H.check('Veli ücret ödemedi ve eşya almadı', await balance(veli) === 100000 && items(veli) === 0);
    veli.quit();
    bot.quit();
  } finally {
    fs.writeFileSync(cfg, original);
  }
  await H.stopServer();
  process.exit(H.summary() ? 1 : 0);
})().catch(async e => { console.error(e); await H.stopServer(); process.exit(2); });
