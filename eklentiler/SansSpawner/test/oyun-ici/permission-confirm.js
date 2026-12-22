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

async function lp(cmd, expected) {
  if (!await H.cmdWait('lp ' + cmd, expected, 10000)) throw new Error('LuckPerms komutu doğrulanmadı: ' + cmd);
}

async function setAccess(bot, test, allow) {
  if (test === 'Yaratıcı mod') {
    const mode = allow ? 'survival' : 'creative';
    H.cmd('minecraft:gamemode ' + mode + ' Ali');
    await waitFor(() => bot.game.gameMode === mode, 'Oyun modu değişmedi');
  } else if (test === 'Rütbe') {
    await lp('user Ali parent ' + (allow ? 'remove' : 'add') + ' kilit',
      allow ? /ali no longer inherits.*kilit/i : /ali now inherits.*kilit/i);
  } else {
    await lp('user Ali permission set sansspawner.use ' + allow,
      new RegExp('Set sansspawner\\.use to ' + allow + ' for ali', 'i'));
  }
}

async function click(bot, at) {
  const n = rows().length, from = bot.chatLog.length;
  bot.setControlState('sneak', true);
  try {
    await H.sleep(250);
    await bot.lookAt(at.offset(0.5, 0.5, 0.5), true);
    await bot.activateBlock(bot.blockAt(at));
    return await waitFor(() => {
      const chat = bot.chatLog.slice(from);
      if (rows().length > n) return 'paid';
      if (chat.some(s => /yetkiniz yok/.test(s))) return 'denied';
      if (chat.some(s => /Yaratıcı modda spawner/.test(s))) return 'creative';
      if (chat.some(s => /\[AB\].*sn içinde/.test(s))) return 'offer';
    }, 'Teklif, ret veya işlem bekleniyordu');
  } finally {
    bot.setControlState('sneak', false);
  }
}

(async () => {
  const props = fs.readFileSync(path.join(srv, 'server.properties'), 'utf8');
  if (!/^server-ip=127\.0\.0\.1$/m.test(props) || !/^level-name=world$/m.test(props) ||
      fs.existsSync(path.join(srv, 'world')) || fs.existsSync(dir)) throw new Error('Temiz yerel sunucu gerekli');
  await H.startServer();
  const cfg = path.join(dir, 'config.yml'), original = fs.readFileSync(cfg, 'utf8');
  try {
    const settings = original.replace('confirm-mode: "GUI"', 'confirm-mode: "CLICK_TWICE"');
    if (settings === original || !settings.includes('confirm-seconds: 5')) throw new Error('Varsayılan ayarlar gerekli');
    fs.writeFileSync(cfg, settings);
    if (!await H.cmdWait('sansspawner reload', /yenilendi/, 15000)) throw new Error('Yükleme başarısız');
    const ali = await H.joinBot('Ali'), veli = await H.joinBot('Veli');
    const bots = [ali, veli];
    for (const bot of bots) {
      H.cmd('deop ' + bot.username);
      H.cmd('minecraft:gamemode survival ' + bot.username);
      H.cmd('minecraft:tp ' + bot.username + (bot === ali ? ' 0.5' : ' 1.5') + ' -60 0.5 0 0');
      H.cmd('eco set ' + bot.username + ' 100000');
      bot.setQuickBarSlot(8);
    }
    await lp('creategroup kilit', /kilit was successfully created/i);
    await lp('group kilit permission set sansspawner.use false', /Set sansspawner.use to false for kilit/i);
    const other = pos.offset(1, 0, 0);
    for (const test of ['Rütbe', 'Doğrudan izin', 'Yaratıcı mod', 'Farklı blok']) {
      const shared = test === 'Rütbe', different = test === 'Farklı blok';
      await spawn(bots, pos);
      if (different) await spawn(bots, other);
      const money = [await balance(ali), await balance(veli)], counts = bots.map(items), n = rows().length;
      const start = Date.now();
      H.check(test + ' ilk teklif', await click(ali, pos) === 'offer');
      if (shared) H.check('Veli de teklif aldı', await click(veli, pos) === 'offer');
      await setAccess(ali, test, false);
      H.check(test + ' reddedildi', await click(ali, different ? other : pos) ===
        (test === 'Yaratıcı mod' ? 'creative' : 'denied'));
      H.check(test + ' ret ücretsiz', rows().length === n && await balance(ali) === money[0]);
      H.check(test + ' rette blok ve eşya korundu', bots.every((b, i) =>
        b.blockAt(pos).name === 'spawner' && items(b) === counts[i]));
      await setAccess(ali, test, true);
      if (!different) {
        const result = await click(ali, pos);
        H.check(test + ' sonrası yeni teklif', result === 'offer', result);
        H.check(test + ' ilk tıkta ücret alınmadı', rows().length === n && await balance(ali) === money[0]);
        H.check(test + ' ilk tıkta blok ve eşya korundu', bots.every((b, i) =>
          b.blockAt(pos).name === 'spawner' && items(b) === counts[i]));
      }
      const payer = shared ? 1 : 0;
      if (ali.blockAt(pos).name === 'spawner') await click(bots[payer], pos);
      H.check(test + ' beş saniye içinde sınandı', Date.now() - start < 5000, Date.now() - start);
      await H.sleep(500);
      const log = rows().slice(n);
      H.check(test + ' doğru oyuncu için tek işlem', log.length === 1 &&
        log[0].includes(' | ' + bots[payer].username + ' | world 0 -60 2 | ZOMBIE | cost=5000.00 | '));
      H.check(test + ' yalnızca onaylayan ödedi', await balance(ali) === money[0] - (shared ? 0 : 5000) &&
        await balance(veli) === money[1] - (shared ? 5000 : 0));
      H.check(test + ' blok ve eşya sonuçla tutarlı', /\| (SUCCESS|FAIL_DESTROY)$/.test(log[0]) &&
        bots.every((b, i) => b.blockAt(pos).name === 'air' &&
          items(b) === counts[i] + Number(i === payer && log[0].endsWith(' | SUCCESS'))));
      if (different) H.check('Diğer blok korunuyor', bots.every(b => b.blockAt(other).name === 'spawner'));
    }
    // Açık menüde yetki geri alındığında işlem başlamamalı.
    fs.writeFileSync(cfg, original);
    if (!await H.cmdWait('sansspawner reload', /yenilendi/, 15000)) throw new Error('Menü modu yüklenmedi');
    await spawn(bots, pos);
    async function open() {
      ali.setControlState('sneak', true);
      try {
        await H.sleep(300);
        await ali.lookAt(pos.offset(0.5, 0.5, 0.5), true);
        await ali.activateBlock(ali.blockAt(pos));
        await waitFor(() => ali.currentWindow?.inventoryStart === 45 && ali.currentWindow.slots[31], 'Menü gelmedi');
      } finally {
        ali.setControlState('sneak', false);
      }
    }
    const before = await balance(ali), count = items(ali), first = rows().length;
    await open();
    await setAccess(ali, 'Doğrudan izin', false);
    const from = ali.chatLog.length;
    await ali.clickWindow(31, 0, 0);
    H.check('Menüde yetki kaybı bildirildi', await H.waitChat(ali, /yetkiniz yok/, 2500, from));
    H.check('Menü reddi ücretsiz', !ali.currentWindow && rows().length === first && await balance(ali) === before);
    H.check('Menü reddi blok ve envanteri korudu', ali.blockAt(pos).name === 'spawner' && items(ali) === count);
    await setAccess(ali, 'Doğrudan izin', true);
    await open();
    await ali.clickWindow(31, 0, 0);
    await H.sleep(650);
    const last = rows().slice(first);
    H.check('Yeni menü tek ödeme aldı', last.length === 1 && last[0].includes(' | Ali | ') &&
      await balance(ali) === before - 5000);
    H.check('Son işlem blok ve envanterle tutarlı', /\| (SUCCESS|FAIL_DESTROY)$/.test(last[0]) &&
      ali.blockAt(pos).name === 'air' && items(ali) === count + Number(last[0].endsWith(' | SUCCESS')));
    for (const bot of bots) bot.quit();
  } finally {
    fs.writeFileSync(cfg, original);
  }
  await H.stopServer();
  process.exit(H.summary() ? 1 : 0);
})().catch(async e => { console.error(e); await H.stopServer(); process.exit(2); });
