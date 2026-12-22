// Yerel ve boş bir Paper dünyasında, varsayılan bedel ve şanslarla çalışır.
const fs = require('fs');
const path = require('path');
const H = require('./harness');
const srv = process.env.SRV;
const dir = path.join(srv, 'plugins/SansSpawner');
const audit = path.join(dir, 'logs/spawner-transactions.log');
const rows = () => fs.existsSync(audit) ? fs.readFileSync(audit, 'utf8').split(/\r?\n/).filter(Boolean) : [];
const pos = new H.Vec3(25, -60, 25);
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

async function membership(name, add) {
  const cmd = add ? 'addmember' : 'removemember';
  if (!await H.cmdWait('rg ' + cmd + ' -w world koruma ' + name,
    add ? /updated with new members/ : /updated with members removed/, 15000)) {
    throw new Error('WorldGuard üyeliği değiştirilemedi');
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
      if (chat.some(s => /can't use that here|yetkiniz yok/.test(s))) return 'denied';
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
      H.cmd('minecraft:tp ' + bot.username + (bot === ali ? ' 25.5' : ' 26.5') + ' -60 23.5 0 0');
      H.cmd('eco set ' + bot.username + ' 100000');
      await membership(bot.username, true);
      bot.setQuickBarSlot(8);
    }
    const other = pos.offset(1, 0, 0);
    for (const test of ['Ortak blok', 'Yeniden onay', 'Farklı blok']) {
      const shared = test === 'Ortak blok', different = test === 'Farklı blok';
      await spawn(bots, pos);
      if (different) await spawn(bots, other);
      const money = [await balance(ali), await balance(veli)], counts = bots.map(items), n = rows().length;
      const start = Date.now();
      H.check(test + ' ilk teklif', await click(ali, pos) === 'offer');
      if (shared) H.check('Veli de teklif aldı', await click(veli, pos) === 'offer');
      await membership('Ali', false);
      H.check(test + ' bölge reddi', await click(ali, different ? other : pos) === 'denied');
      H.check(test + ' ret ücretsiz', rows().length === n && await balance(ali) === money[0]);
      H.check(test + ' rette blok ve eşya korundu', bots.every((b, i) =>
        b.blockAt(pos).name === 'spawner' && items(b) === counts[i]));
      await membership('Ali', true);
      if (!different) {
        const result = await click(ali, pos);
        H.check(test + ' üyelik geri gelince yeni teklif', result === 'offer', result);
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
        log[0].includes(' | ' + bots[payer].username + ' | world 25 -60 25 | ZOMBIE | cost=5000.00 | '));
      H.check(test + ' yalnızca onaylayan ödedi', await balance(ali) === money[0] - (shared ? 0 : 5000) &&
        await balance(veli) === money[1] - (shared ? 5000 : 0));
      H.check(test + ' blok ve eşya sonuçla tutarlı', /\| (SUCCESS|FAIL_DESTROY)$/.test(log[0]) &&
        bots.every((b, i) => b.blockAt(pos).name === 'air' &&
          items(b) === counts[i] + Number(i === payer && log[0].endsWith(' | SUCCESS'))));
      if (different) H.check('Diğer blok korunuyor', bots.every(b => b.blockAt(other).name === 'spawner'));
    }
    // Üyelik korunurken yalnızca kırma izni değişsin.
    const setBreak = async flag => {
      const line = await H.cmdWait('rg flag -w world koruma block-break ' + flag,
        /Region flag block-break set/, 15000);
      if (!line?.includes(flag.toUpperCase())) throw new Error('Kırma kuralı değişmedi');
    };
    await spawn(bots, pos);
    const before = await balance(ali), count = items(ali), first = rows().length;
    const started = Date.now();
    H.check('Kural değişmeden önce teklif', await click(ali, pos) === 'offer');
    await setBreak('deny');
    H.check('Kırma izni yokken onay reddedildi', await click(ali, pos) === 'denied');
    H.check('Retten sonra blok ve envanter korundu', ali.blockAt(pos).name === 'spawner' && items(ali) === count);
    await setBreak('allow');
    H.check('Kırma izni dönünce yeni teklif', await click(ali, pos) === 'offer');
    H.check('Kural testi beş saniye içinde tamamlandı', Date.now() - started < 5000);
    H.check('Yeni onaya kadar ücret yok', rows().length === first && await balance(ali) === before);
    if (ali.blockAt(pos).name === 'spawner') await click(ali, pos);
    await H.sleep(500);
    const last = rows().slice(first);
    H.check('Yeni onay tek ödeme aldı', last.length === 1 && last[0].includes(' | Ali | ') &&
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
