// Yerel ve boş bir Paper dünyasında, varsayılan bedel ve şanslarla çalışır.
const fs = require('fs');
const path = require('path');
const H = require('./harness');
const srv = process.env.SRV;
const dir = path.join(srv, 'plugins/SansSpawner');
const config = path.join(dir, 'config.yml');
const audit = path.join(dir, 'logs/spawner-transactions.log');
const rows = () => fs.existsSync(audit) ? fs.readFileSync(audit, 'utf8').split(/\r?\n/).filter(Boolean) : [];
const pos = new H.Vec3(0, -60, 2);
const prompt = /\[AB\].*içinde yine Shift/;
const blocked = /Doğal spawner için Shift \+ sağ tıklayın/;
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

async function click(bot, at) {
  const from = bot.chatLog.length, n = rows().length;
  bot.setControlState('sneak', true);
  try {
    await H.sleep(350);
    await bot.lookAt(at.offset(0.5, 0.5, 0.5), true);
    await bot.activateBlock(bot.blockAt(at));
    await waitFor(() => rows().length > n || bot.chatLog.slice(from).some(s => prompt.test(s)),
      'Teklif veya işlem bekleniyordu');
    await H.sleep(500);
    return bot.chatLog.slice(from).some(s => prompt.test(s));
  } finally {
    bot.setControlState('sneak', false);
  }
}

async function offer(bot, at, label) {
  const money = await balance(bot), count = items(bot), n = rows().length;
  const offered = await click(bot, at);
  H.check(label + ' yeni teklif gösterdi', offered);
  H.check(label + ' ücret ve işlem yok', await balance(bot) === money && rows().length === n);
  H.check(label + ' blok ve eşya korundu', bot.blockAt(at).name === 'spawner' && items(bot) === count);
  return offered;
}

async function confirm(bot, at, label) {
  const money = await balance(bot), count = items(bot), n = rows().length;
  const offered = await click(bot, at);
  const log = rows().slice(n);
  H.check(label + ' tek ödeme', !offered && await balance(bot) === money - 5000 && log.length === 1 &&
    log[0].includes(' | ' + bot.username + ' | ') && log[0].includes(' | cost=5000.00 | '));
  H.check(label + ' sonuç, blok ve eşya tutarlı', bot.blockAt(at).name === 'air' &&
    /\| (SUCCESS|FAIL_DESTROY)$/.test(log[0]) && items(bot) === count + Number(log[0].endsWith(' | SUCCESS')));
}

// EXPIRY_TEST=1 node pair-confirm.js — varsayılan beş saniyelik onay süresi.
async function checkExpiry(bots, original) {
  const [ali, veli] = bots;
  const before = rows().length;
  fs.writeFileSync(config, original.replace('confirm-mode: "GUI"', 'confirm-mode: "CLICK_TWICE"'));
  if (!await H.cmdWait('sansspawner reload', /yenilendi/, 15000)) throw new Error('Ayarlar yüklenmedi');
  await spawn(bots, pos);
  const from = ali.chatLog.length;
  await offer(ali, pos, 'Ali süre başlangıcı');
  H.check('Teklif süresi beş saniye', ali.chatLog.slice(from).some(s => /\b5 sn içinde yine Shift/.test(s)));

  // İlk teklif görüldükten sonra saymaya başla. Veli daha geç tıklasın.
  const first = performance.now();
  await H.sleep(3500);
  const second = performance.now();
  await offer(veli, pos, 'Veli geç başlayan teklif');
  await H.sleep(Math.max(0, first + 5100 - performance.now()));
  await offer(ali, pos, 'Ali süre dolunca');
  await confirm(veli, pos, 'Veli geçerli teklifini onayladı');
  H.check('Veli kendi süresi içinde onayladı', performance.now() - second < 5000);
  H.check('Yalnız Veli ödedi', rows().length === before + 1 &&
    await balance(ali) === 90000 && await balance(veli) === 85000);

  await spawn(bots, pos);
  await offer(ali, pos, 'Ali yeni blok');
  for (let i = 1; i <= 2; i++) {
    await H.sleep(5100);
    await offer(ali, pos, 'Ali süre yenileme ' + i);
  }
  await confirm(ali, pos, 'Ali son teklifi onayladı');
  H.check('İki onay için iki işlem', rows().length === before + 2 &&
    await balance(ali) === 85000 && await balance(veli) === 85000);
}

async function respawnHere(bot) {
  const uuid = bot.player.uuid;
  let died = false, back = false;
  bot.once('death', () => { died = true; });
  bot.once('respawn', () => { back = true; });
  H.cmd('minecraft:spawnpoint ' + bot.username + ' 0 -60 0');
  H.cmd('minecraft:kill ' + bot.username);
  await waitFor(() => died && back && bot.isAlive && bot.health > 0, 'Ölüm ve yeniden doğma doğrulanamadı');
  await waitFor(() => bot.game.dimension === 'overworld' && bot.blockAt(pos)?.name === 'spawner' &&
    bot.entity.position.distanceTo(pos.offset(0.5, 0, -1.5)) < 1, 'Oyuncu aynı spawner konumuna dönmedi');
  H.check('Aynı oyuncu aynı dünyada yeniden doğdu', !!uuid && bot.player.uuid === uuid);
}

// SESSION_TEST=1 node pair-confirm.js — iki bekleyen teklif varken normal
// yeniden başlatma, bağlantı kesilmesi, dünya değişimi ve yeniden doğma.
async function rejoin(name, uuid) {
  const bot = await H.joinBot(name);
  if (!uuid || bot.player.uuid !== uuid) throw new Error(name + ' aynı kimlikle dönmedi');
  await waitFor(() => bot.blockAt(pos)?.name === 'spawner', 'Spawner geri gelmedi');
  return bot;
}

async function checkSessions(ali, veli) {
  const aliId = ali.player.uuid, veliId = veli.player.uuid;
  const start = Date.now();
  await offer(ali, pos, 'Kapanış öncesi Ali');
  await offer(veli, pos, 'Kapanış öncesi Veli');
  await H.stopServer();
  await H.startServer();
  veli = await rejoin('Veli', veliId);
  ali = await rejoin('Ali', aliId);
  await offer(veli, pos, 'Açılış sonrası Veli');
  await offer(ali, pos, 'Açılış sonrası Ali');
  H.check('Yeniden başlatma eski tekliflerin süresi içinde sınandı', Date.now() - start < 120000);

  // Veli bağlı kalır. Aşağıdaki kırma testinde ilk sağ tıkıyla ödeme yapabilmeli.
  const from = H.lines.length;
  ali._client.socket.destroy();
  if (!await H.waitLine(/Ali left the game/, 10000, from)) throw new Error('Ali çıkmadı');
  ali = await rejoin('Ali', aliId);
  await offer(ali, pos, 'Bağlantısı kesilip dönen Ali');
  H.check('Yeniden giriş eski tekliflerin süresi içinde sınandı', Date.now() - start < 120000);
  // Ali Nether'da hiçbir bloğa tıklamadan geri döner. Veli aynı blokta bekler.
  H.cmd('minecraft:execute in minecraft:the_nether run minecraft:tp Ali 0.5 130 0.5');
  await waitFor(() => ali.game.dimension === 'the_nether' && ali.blockAt(new H.Vec3(0, 127, 0)),
    'Ali Nether dünyasına ulaşamadı');
  H.cmd('minecraft:execute in minecraft:overworld run minecraft:tp Ali 0.5 -60 0.5 0 0');
  await waitFor(() => ali.game.dimension === 'overworld' && ali.blockAt(pos)?.name === 'spawner' &&
    Math.abs(ali.entity.position.y - pos.y) < 0.2, 'Ali ilk spawner konumuna dönemedi');
  await offer(ali, pos, 'Dünya değiştirip dönen Ali');
  H.check('Dünya geçişinde eski teklif süresi dolmadı', Date.now() - start < 120000);
  await respawnHere(ali);
  await offer(ali, pos, 'Aynı dünyada yeniden doğan Ali');
  H.check('Yeniden doğduktan sonra eski teklif süresi dolmadı', Date.now() - start < 120000);
  H.check('Oturum değişimleri ücretsiz ve eşyasız', !rows().length &&
    await balance(ali) === 100000 && await balance(veli) === 100000 && !items(ali) && !items(veli));
  return [ali, veli];
}

(async () => {
  const props = fs.readFileSync(path.join(srv, 'server.properties'), 'utf8');
  if (!/^server-ip=127\.0\.0\.1$/m.test(props) || !/^level-name=world$/m.test(props) ||
      fs.existsSync(path.join(srv, 'world')) || fs.existsSync(dir)) throw new Error('Temiz yerel sunucu gerekli');
  await H.startServer();
  const original = fs.readFileSync(config, 'utf8');
  try {
    const sessions = process.env.SESSION_TEST === '1';
    fs.writeFileSync(config, original.replace('confirm-mode: "GUI"', 'confirm-mode: "CLICK_TWICE"')
      .replace('confirm-seconds: 5', sessions ? "confirm-seconds: 120" : "confirm-seconds: 60"));
    if (!await H.cmdWait('sansspawner reload', /yenilendi/, 15000)) throw new Error('Ayarlar yüklenmedi');
    let bots = [await H.joinBot('Ali'), await H.joinBot('Veli')];
    for (const bot of bots) {
      H.cmd('deop ' + bot.username);
      H.cmd('minecraft:gamemode survival ' + bot.username);
      H.cmd('minecraft:tp ' + bot.username + (bot.username === 'Ali' ? ' 0.5' : ' 1.5') + ' -60 0.5 0 0');
      H.cmd('eco set ' + bot.username + ' 100000');
    }
    await spawn(bots, pos);
    if (sessions) bots = await checkSessions(...bots);
    const [ali, veli] = bots;
    H.cmd('minecraft:give Ali minecraft:diamond_pickaxe');
    await ali.equip(await waitFor(() => ali.inventory.items().find(i => i.name === 'diamond_pickaxe'),
      'Kazma gelmedi'), 'hand');
    const start = Date.now();
    if (!sessions) {
      await offer(ali, pos, 'Ali ilk tık');
      await offer(veli, pos, 'Veli ilk tık');
    }
    const from = ali.chatLog.length;
    await ali.dig(ali.blockAt(pos));
    H.check('Ali kırma uyarısı aldı', await H.waitChat(ali, blocked, 15000, from));
    await H.sleep(700);
    H.check('Kırma iki oyuncudan da ücret almadı', !rows().length && await balance(ali) === 100000 &&
      await balance(veli) === 100000 && bots.every(b => b.blockAt(pos).name === 'spawner' && !items(b)));
    await offer(ali, pos, 'Ali kırma sonrası');
    await confirm(veli, pos, 'Veli bekleyen onay');
    H.check('Ali işlemden etkilenmedi', await balance(ali) === 100000 && !items(ali));
    await waitFor(() => bots.every(b => b.blockAt(pos).name === 'air'), 'Eski blok kaldırılmadı');
    await spawn(bots, pos);
    const fresh = await offer(ali, pos, 'Ali aynı konumda yeni spawner');
    H.check('Eski teklifin süresi dolmadan sınandı', Date.now() - start < 60000);
    if (fresh) await confirm(ali, pos, 'Ali yeni onay');
    H.check('İki blok için iki işlem', rows().length === 2 && await balance(ali) === 95000 &&
      await balance(veli) === 95000);

    // Bir konumu temizlemek başka bir spawner için verilen teklifi iptal etmemeli.
    const other = pos.offset(2, 0, 0);
    veli.setQuickBarSlot(8);
    await spawn(bots, pos);
    await spawn(bots, other);
    await offer(veli, other, 'Veli farklı konum');
    await offer(ali, pos, 'Ali ilk konum');
    await confirm(ali, pos, 'Ali ilk konum');
    await confirm(veli, other, 'Veli farklı konumda bekleyen onay');
    H.check('Dört blok için dört işlem', rows().length === 4 && await balance(ali) === 90000 &&
      await balance(veli) === 90000);
    if (process.env.EXPIRY_TEST === '1') await checkExpiry(bots, original);
    for (const bot of bots) bot.quit();
  } finally {
    fs.writeFileSync(config, original);
  }
  await H.stopServer();
  process.exit(H.summary() ? 1 : 0);
})().catch(async e => { console.error(e); await H.stopServer(); process.exit(2); });
