// Yerel ve boş bir Paper dünyasında, varsayılan bedel ve şanslarla çalışır.
const fs = require('fs');
const path = require('path');
const H = require('./harness');
const srv = process.env.SRV;
const dir = path.join(srv, 'plugins/SansSpawner');
const audit = path.join(dir, 'logs/spawner-transactions.log');
const rows = () => fs.existsSync(audit) ? fs.readFileSync(audit, 'utf8').split(/\r?\n/).filter(Boolean) : [];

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

const main = 'overworld', nether = 'the_nether';
const height = world => world === main ? -60 : 130;

async function move(bot, world) {
  const x = bot.username === 'Can' ? 2.5 : 0.5;
  H.cmd('minecraft:execute in minecraft:' + world + ' run minecraft:tp ' +
    bot.username + ' ' + x + ' ' + height(world) + ' 0.5 0 0');
  await waitFor(() => bot.game.dimension === world && Math.abs(bot.entity.position.y - height(world)) < 0.2,
    bot.username + ' hedef dünyaya ulaşamadı ' + world);
  await H.sleep(300);
}

function expectBars(label, bot, ...players) {
  const titles = bot.bossBars.map(b => H.text(b.title));
  H.check(label + ' / ' + bot.username, titles.length === players.length &&
    players.every(name => titles.some(t => t.includes(name + ' › Blaze Spawnerı'))), titles.join(' | '));
}

async function attempt(bot) {
  const world = bot.game.dimension;
  const at = new H.Vec3(0, height(world), 2);
  const n = rows().length;
  H.cmd('minecraft:execute in minecraft:' + world + ' run minecraft:setblock ' +
    at.toArray().join(' ') + ' minecraft:spawner{SpawnData:{entity:{id:"minecraft:blaze"}}}');
  await waitFor(() => bot.blockAt(at)?.name === 'spawner', 'Blaze spawner görünmüyor');
  await open(bot, at);
  await bot.clickWindow(31, 0, 0);
  await waitFor(() => rows().length > n && !bot.currentWindow && bot.blockAt(at)?.name === 'air',
    'Blaze işlemi tamamlanmadı');
  await H.sleep(300);
  const line = rows()[n];
  H.check(world + ' tek ücretli deneme', rows().length === n + 1 &&
    line.includes(' | ' + bot.username + ' | ') && line.includes(' | BLAZE | cost=25000.00 | ') &&
    / (SUCCESS|FAIL_DESTROY)$/.test(line));
}

(async () => {
  const props = fs.readFileSync(path.join(srv, 'server.properties'), 'utf8');
  if (!/^server-ip=127\.0\.0\.1$/m.test(props) || !/^level-name=world$/m.test(props) ||
      ['world', 'world_nether', 'world_the_end'].some(w => fs.existsSync(path.join(srv, w))) ||
      fs.existsSync(dir)) throw new Error('Temiz yerel sunucu gerekli');
  await H.startServer();
  const cfg = path.join(dir, 'config.yml'), base = fs.readFileSync(cfg, 'utf8');
  async function scope(value) {
    if (!base.includes('scope: "GLOBAL"') || !base.includes('max-concurrent: 2') ||
        !base.includes('duration-seconds: 7')) throw new Error('Varsayılan ayarlar gerekli');
    const text = base.replace('scope: "GLOBAL"', 'scope: "' + value + '"')
      .replace('max-concurrent: 2', 'max-concurrent: 1')
      .replace('duration-seconds: 7', 'duration-seconds: 20');
    fs.writeFileSync(cfg, text);
    if (!await H.cmdWait('sansspawner reload', /yenilendi/, 15000)) throw new Error('Yenileme başarısız');
    await H.sleep(300);
  }
  try {
    await scope('WORLD');
    const ali = await H.joinBot('Ali'), veli = await H.joinBot('Veli');
    for (const bot of [ali, veli]) {
      H.cmd('deop ' + bot.username);
      H.cmd('minecraft:gamemode survival ' + bot.username);
      H.cmd('eco set ' + bot.username + ' 100000');
    }
    await move(ali, main);
    // Nether tavanındaki geçici platform.
    H.cmd('minecraft:execute in minecraft:the_nether run minecraft:tp Veli 0.5 130 0.5');
    await waitFor(() => veli.game.dimension === nether, 'Nether yüklenemedi');
    // Boyut paketi, platformun bulunduğu chunk yüklenmeden gelebilir.
    const floor = new H.Vec3(0, 129, 0);
    await waitFor(() => veli.blockAt(floor), 'Nether zemini yüklenemedi');
    H.cmd('minecraft:execute in minecraft:the_nether run minecraft:fill 0 129 0 4 129 4 minecraft:stone');
    await waitFor(() => veli.blockAt(floor)?.name === 'stone', 'Nether platformu kurulamadı');
    await move(veli, nether);
    const can = await H.joinBot('Can');
    await move(can, main);
    await attempt(ali);
    const started = Date.now();
    expectBars('İşlem sahibi', ali, 'Ali');
    expectBars('Aynı dünya', can, 'Ali');
    expectBars('Farklı dünya', veli);
    await move(can, nether);
    expectBars('Dünyadan çıkış', can);
    await attempt(veli);
    expectBars('Bağımsız dünya sınırı', ali, 'Ali');
    expectBars('Nether işlemi', veli, 'Veli');
    expectBars('Nether izleyicisi', can, 'Veli');
    await move(can, main);
    expectBars('Geri dönüş', can, 'Ali');
    await move(can, nether);
    expectBars('İkinci geçiş', can, 'Veli');
    can.quit();
    await H.sleep(900);
    const again = await H.joinBot('Can');
    await H.sleep(450);
    if (Date.now() - started > 17000) throw new Error('Duyuru süresi aşıldı');
    H.check('Nether konumu korundu', again.game.dimension === nether);
    expectBars('Yeniden giriş', again, 'Veli');
    // Aynı ekranda tek yer varken dünyaya dönüş daha yeni önizlemeyi kapatmamalı.
    if (!await H.cmdWait('lp user Can permission set sansspawner.admin true',
        /Set sansspawner\.admin to true for can/i, 10000)) throw new Error('Önizleme izni verilemedi');
    again.chat('/sansspawner announce rare blaze');
    await waitFor(() => again.bossBars.some(b => H.text(b.title).includes('Can ›')), 'Önizleme gelmedi');
    expectBars('Özel önizleme', again, 'Can');
    expectBars('Nether duyurusu korundu', veli, 'Veli');
    await move(again, main);
    expectBars('Geçişte önizleme korundu', again, 'Can');
    expectBars('Normal dünya duyurusu korundu', ali, 'Ali');
    await move(again, nether);
    expectBars('Dönüşte önizleme korundu', again, 'Can');
    const first = veli.bossBars[0]?.entityUUID;
    await attempt(veli);
    expectBars('Yeni dünya duyurusu eski önizlemenin yerini aldı', again, 'Veli');
    H.check('Nether sınırı yalnızca eski Nether çubuğunu kaldırdı',
      veli.bossBars.length === 1 && veli.bossBars[0].entityUUID !== first && ali.bossBars.length === 1);
    if (Date.now() - started > 19000) throw new Error('Dünya duyurularının süresi aşıldı');

    await scope('GLOBAL');
    H.check('Yenileme temizliği', [ali, veli, again].every(b => !b.bossBars.length));
    await attempt(ali);
    expectBars('GLOBAL başka dünya', again, 'Ali');
    await move(again, main);
    expectBars('GLOBAL geçişte tek çubuk', again, 'Ali');
    await scope('PLAYER');
    await attempt(ali);
    expectBars('PLAYER sahibi', ali, 'Ali');
    expectBars('PLAYER izleyici', again);
    await move(again, nether);
    expectBars('PLAYER geçiş', again);
    H.check('Beş işlem ve doğru bakiyeler', rows().length === 5 &&
      await balance(ali) === 25000 && await balance(veli) === 50000);
    const ownerBar = ali.bossBars[0]?.entityUUID;
    await attempt(veli);
    expectBars('PLAYER ikinci oyuncu', veli, 'Veli');
    expectBars('PLAYER bağımsız sınır', ali, 'Ali');
    expectBars('PLAYER diğer dünyadaki izleyici', again);
    const otherBar = veli.bossBars[0]?.entityUUID;
    await move(veli, main);
    expectBars('PLAYER sahibi dünya değiştirince', veli, 'Veli');
    await attempt(ali);
    expectBars('PLAYER yalnızca kendi çubuğunu yeniler', ali, 'Ali');
    H.check('PLAYER önceki çubuk değişti', !!ownerBar && ali.bossBars.length === 1 &&
      ali.bossBars[0].entityUUID !== ownerBar);
    H.check('PLAYER diğer oyuncunun çubuğu aynı kaldı',
      !!otherBar && veli.bossBars.length === 1 && veli.bossBars[0].entityUUID === otherBar);
    H.check('Yedi işlem ve doğru bakiyeler', rows().length === 7 &&
      await balance(ali) === 0 && await balance(veli) === 25000);
    veli.quit();
    await H.sleep(900);
    const returned = await H.joinBot('Veli');
    await H.sleep(450);
    expectBars('PLAYER yeniden girişte eski çubuk yok', returned);
    expectBars('PLAYER diğer oyuncu ayrıldığında', ali, 'Ali');
    for (const bot of [ali, returned, again]) bot.quit();
  } finally {
    fs.writeFileSync(cfg, base);
  }
  await H.stopServer();
  process.exit(H.summary() ? 1 : 0);
})().catch(async e => { console.error(e); await H.stopServer(); process.exit(2); });
