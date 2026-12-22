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

const twice = process.env.TWICE === '1';
const prompt = /\[AB\].*içinde yine Shift/;

async function interact(bot) {
  const from = bot.chatLog.length, n = rows().length;
  bot.setQuickBarSlot(8);
  bot.setControlState('sneak', true);
  try {
    await H.sleep(350);
    await bot.lookAt(pos.offset(0.5, 0.5, 0.5), true);
    await bot.activateBlock(bot.blockAt(pos));
    await waitFor(() => twice ? rows().length > n || bot.chatLog.slice(from).some(s => prompt.test(s))
      : bot.currentWindow?.inventoryStart === 45 && bot.currentWindow.slots[31], 'Onay yanıtı gelmedi');
    return twice ? bot.chatLog.slice(from).some(s => prompt.test(s)) : bot.currentWindow;
  } finally {
    bot.setControlState('sneak', false);
  }
}

async function confirm(bot) {
  if (twice) return interact(bot);
  const from = bot.chatLog.length;
  await bot.clickWindow(31, 0, 0);
  await waitFor(() => !bot.currentWindow, 'Menü kapanmadı');
  await H.sleep(500);
  return bot.chatLog.slice(from).some(s => s.includes('artık yerinde değil'));
}

const source = pos.offset(1, 0, 0);
const marker = source.offset(0, 0, 1);
const anchor = process.env.ANCHOR === '1';

async function detonate(bot) {
  if (anchor) {
    await bot.lookAt(source.offset(0.5, 0.5, 0.5), true);
    await bot.activateBlock(bot.blockAt(source));
  } else {
    H.cmd('minecraft:summon minecraft:tnt 1.5 -60 2.5 {fuse:1}');
  }
  // Cam kırılmadıysa patlama kanıtlanmadı. Koruma testini geçmiş sayma.
  await waitFor(() => bot.blockAt(marker)?.name !== 'glass', 'Patlama camı kırmadı');
  await H.sleep(350);
  H.cmd('minecraft:fill -5 -60 -4 6 -56 8 minecraft:air replace minecraft:fire');
}

(async () => {
  const props = fs.readFileSync(path.join(srv, 'server.properties'), 'utf8');
  if (!/^server-ip=127\.0\.0\.1$/m.test(props) || !/^level-name=world$/m.test(props) ||
      fs.existsSync(path.join(srv, 'world')) || fs.existsSync(dir)) throw new Error('Temiz yerel sunucu gerekli');
  await H.startServer();
  const cfg = path.join(dir, 'config.yml'), original = fs.readFileSync(cfg, 'utf8');
  try {
    const ali = await H.joinBot('Ali'), veli = await H.joinBot('Veli');
    const bots = [ali, veli];
    H.cmd('minecraft:fill -6 -61 -6 7 -61 9 minecraft:bedrock');
    for (const bot of bots) {
      H.cmd('deop ' + bot.username);
      H.cmd('minecraft:gamemode survival ' + bot.username);
      H.cmd('minecraft:effect give ' + bot.username + ' minecraft:resistance infinite 4 true');
      H.cmd('minecraft:attribute ' + bot.username + ' minecraft:explosion_knockback_resistance base set 1');
      H.cmd('eco set ' + bot.username + ' 100000');
    }
    for (const protect of [true, false]) {
      const label = protect ? 'Koruma açık' : 'Koruma kapalı';
      let working = original.replace('protect-natural-from-explosions: true',
        'protect-natural-from-explosions: ' + protect);
      if (twice) working = working.replace('confirm-mode: "GUI"', 'confirm-mode: "CLICK_TWICE"');
      fs.writeFileSync(cfg, working);
      if (!await H.cmdWait('sansspawner reload', /yenilendi/, 15000)) throw new Error('Yükleme başarısız');
      H.cmd('minecraft:tp Ali 0.5 -60 0.5 0 0');
      H.cmd('minecraft:tp Veli 1.5 -60 0.5 0 0');
      await H.sleep(500);
      await spawn(bots, pos);
      H.cmd('minecraft:setblock 1 -60 3 minecraft:glass');
      if (anchor) H.cmd('minecraft:setblock 1 -60 2 minecraft:respawn_anchor[charges=1]');
      await waitFor(() => bots.every(b => b.blockAt(marker)?.name === 'glass' &&
        (!anchor || b.blockAt(source)?.name === 'respawn_anchor')), 'Patlama hazırlığı eksik');
      const before = await balance(ali), n = rows().length, count = items(ali);
      const start = Date.now(), old = await interact(ali);
      H.check(label + ' ilk teklif ücretsiz', old && rows().length === n && await balance(ali) === before);
      await detonate(veli);
      await waitFor(() => bots.every(b => b.blockAt(marker)?.name === 'air' &&
        b.blockAt(pos)?.name === (protect ? 'spawner' : 'air')), 'Beklenmeyen patlama sonucu');
      H.check(label + ' patlama ücretsiz', rows().length === n && await balance(ali) === before &&
        await balance(veli) === 100000);
      H.check(label + ' envantere spawner eklenmedi', items(ali) === count && !items(veli));
      if (!protect) await spawn(bots, pos);
      if (!twice && ali.currentWindow !== old) throw new Error('İlk menü açık kalmadı');
      const rejected = await confirm(ali);
      if (twice) H.check(label + ' ilk teklifin süresi dolmadı', Date.now() - start < 5000, Date.now() - start);
      await H.sleep(650);
      if (!protect) {
        H.check('Eski onay ödeme başlatmadı', rejected && rows().length === n && await balance(ali) === before);
        H.check('Yeni blok ve envanter korundu', bots.every(b => b.blockAt(pos).name === 'spawner') &&
          items(ali) === count && items(veli) === 0);
        if (!rejected) break;
        if (!twice) await interact(ali);
        await confirm(ali);
        await H.sleep(650);
      }
      const log = rows().slice(n);
      H.check(label + ' geçerli onay tek ücret aldı', log.length === 1 && log[0].includes(' | Ali | ') &&
        log[0].includes(' | cost=5000.00 | ') && await balance(ali) === before - 5000);
      H.check(label + ' blok ve eşya sonuçla tutarlı', ali.blockAt(pos).name === 'air' &&
        /\| (SUCCESS|FAIL_DESTROY)$/.test(log[0]) && items(ali) === count + Number(log[0].endsWith(' | SUCCESS')));
    }
    for (const bot of bots) bot.quit();
  } finally {
    fs.writeFileSync(cfg, original);
  }
  await H.stopServer();
  process.exit(H.summary() ? 1 : 0);
})().catch(async e => { console.error(e); await H.stopServer(); process.exit(2); });
