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

async function membership(name, add) {
  const cmd = add ? 'addmember' : 'removemember';
  if (!await H.cmdWait('rg ' + cmd + ' -w world koruma ' + name,
    add ? /updated with new members/ : /updated with members removed/, 15000)) {
    throw new Error('WorldGuard üyeliği değiştirilemedi');
  }
}

(async () => {
  const props = fs.readFileSync(path.join(srv, 'server.properties'), 'utf8');
  if (!/^server-ip=127\.0\.0\.1$/m.test(props) || !/^level-name=world$/m.test(props) ||
      fs.existsSync(path.join(srv, 'world')) || fs.existsSync(dir)) throw new Error('Temiz yerel sunucu gerekli');
  await H.startServer();
  const cfg = path.join(dir, 'config.yml'), original = fs.readFileSync(cfg, 'utf8');
  try {
    let working = original.replace('natural-break-mode: "CANCEL"', 'natural-break-mode: "NO_DROP"');
    if (working === original) throw new Error('Varsayılan CANCEL ayarı gerekli');
    if (twice) working = working.replace('confirm-mode: "GUI"', 'confirm-mode: "CLICK_TWICE"')
      .replace('confirm-seconds: 5', 'confirm-seconds: 30');
    fs.writeFileSync(cfg, working);
    if (!await H.cmdWait('sansspawner reload', /yenilendi/, 15000)) throw new Error('Yükleme başarısız');
    const ali = await H.joinBot('Ali'), veli = await H.joinBot('Veli');
    const bots = [ali, veli];
    for (const bot of bots) {
      H.cmd('deop ' + bot.username);
      H.cmd('minecraft:gamemode survival ' + bot.username);
      H.cmd('minecraft:tp ' + bot.username + (bot === ali ? ' 25.5' : ' 26.5') + ' -60 23.5 0 0');
      H.cmd('eco set ' + bot.username + ' 100000');
      await membership(bot.username, true);
    }
    const enchanted = process.env.EE_TOOL === '1';
    H.cmd('minecraft:give Veli minecraft:diamond_pickaxe' + (enchanted ?
      '[enchantments={"excellentenchants:silk_spawner":1,"minecraft:silk_touch":1,"minecraft:efficiency":4}]' : ''));
    await veli.equip(await waitFor(() => veli.inventory.items().find(i => i.name === 'diamond_pickaxe'),
      'Kazma gelmedi'), 'hand');
    const held = await H.cmdWait('data get entity Veli SelectedItem', /following entity data/, 15000);
    H.check('Kazma ve büyüler', held?.includes('diamond_pickaxe') &&
      ['excellentenchants:silk_spawner', 'silk_touch', 'efficiency'].every(k => held.includes(k) === enchanted));
    await spawn(bots, pos);
    const start = Date.now(), old = await interact(ali);
    H.check('İlk teklif ücretsiz', old && !rows().length && await balance(ali) === 100000);
    const from = veli.chatLog.length;
    await veli.dig(veli.blockAt(pos));
    await waitFor(() => bots.every(b => b.blockAt(pos).name === 'air'), 'Kırma tamamlanmadı');
    await H.sleep(700);
    H.check('NO_DROP kırması', !veli.currentWindow &&
      veli.chatLog.slice(from).some(s => s.includes('Doğal spawner kırıldı')));
    H.check('Kırma ücretsiz', !rows().length && await balance(veli) === 100000 && await balance(ali) === 100000);
    H.check('Kırma eşya vermedi', bots.every(b => !items(b)) &&
      !Object.values(veli.entities).some(e => e.name === 'item' && e.position.distanceTo(pos) < 5));
    await spawn(bots, pos);
    if (!twice && ali.currentWindow !== old) throw new Error('İlk menü açık kalmadı');
    const rejected = await confirm(ali);
    await H.sleep(500);
    H.check(twice ? 'Yeni teklif gösterildi' : 'Eski menü reddedildi', rejected);
    if (twice) H.check('Eski teklifin süresi dolmadı', Date.now() - start < 30000);
    H.check('Eski onaydan ücret ve işlem yok', await balance(ali) === 100000 && !rows().length);
    H.check('Yeni blok ve envanter korundu', bots.every(b => b.blockAt(pos).name === 'spawner' && !items(b)));

    // Aynı oyuncunun izni kaldırılırsa kırma iptal edilmeli ve Ali onay verebilmeli.
    if (!rejected && ali.blockAt(pos).name === 'air') await spawn(bots, pos);
    await membership('Veli', false);
    if (!twice || !rejected) await interact(ali);
    const before = await balance(ali), n = rows().length, count = items(ali);
    const mark = veli.chatLog.length;
    await veli.dig(veli.blockAt(pos));
    await H.sleep(800);
    H.check('WorldGuard kırmayı engelledi', veli.chatLog.slice(mark).some(s => s.includes("can't break")) &&
      bots.every(b => b.blockAt(pos).name === 'spawner'));
    H.check('Engellenen kırma ücretsiz', await balance(veli) === 100000 && await balance(ali) === before &&
      rows().length === n && items(veli) === 0);
    await confirm(ali);
    await H.sleep(800);
    const log = rows().slice(n);
    H.check('Geçerli teklif tek ödeme aldı', log.length === 1 && log[0].includes(' | Ali | ') &&
      log[0].includes(' | cost=5000.00 | ') && await balance(ali) === before - 5000);
    H.check('Sonuç blok ve eşya ile tutarlı', ali.blockAt(pos).name === 'air' &&
      /\| (SUCCESS|FAIL_DESTROY)$/.test(log[0]) && items(ali) === count + Number(log[0].endsWith(' | SUCCESS')));
    for (const bot of bots) bot.quit();
  } finally {
    fs.writeFileSync(cfg, original);
  }
  await H.stopServer();
  process.exit(H.summary() ? 1 : 0);
})().catch(async e => { console.error(e); await H.stopServer(); process.exit(2); });
