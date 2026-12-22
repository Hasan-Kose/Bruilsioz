// Yerel ve boş bir Paper dünyasında, varsayılan bedel ve şanslarla çalışır.
const fs = require('fs');
const path = require('path');
const H = require('./harness');
const srv = process.env.SRV;
const dir = path.join(srv, 'plugins/SansSpawner');
const audit = path.join(dir, 'logs/spawner-transactions.log');
const rows = () => fs.existsSync(audit) ? fs.readFileSync(audit, 'utf8').split(/\r?\n/).filter(Boolean) : [];
const pos = new H.Vec3(0, -60, 2);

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
  H.cmd('minecraft:setblock ' + at.toArray().join(' ') + ' minecraft:spawner{SpawnData:{entity:{id:"minecraft:blaze"}}}');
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

function hasBar(bot, player) {
  return bot.bossBars.some(b => H.text(b.title).includes(player + ' › Blaze Spawnerı'));
}

async function preview(bot, kind) {
  const count = bot.created.length;
  bot.chat('/sansspawner announce ' + kind + ' blaze');
  await waitFor(() => bot.created.length > count, 'Önizleme çubuğu gelmedi');
  await H.sleep(150);
  H.check(bot.username + ' için ' + kind + ' önizlemesi açıldı', hasBar(bot, bot.username));
}

async function reload() {
  if (!await H.cmdWait('sansspawner reload', /yenilendi/, 15000)) throw new Error('Yenileme başarısız');
  await H.sleep(300);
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
  for (const bot of bots) {
    bot.created = [];
    bot.on('bossBarCreated', bar => bot.created.push(bar.entityUUID));
  }
  if (!await H.cmdWait('lp user Veli permission set sansspawner.admin true',
      /Set sansspawner\.admin to true for veli/i, 10000)) throw new Error('Önizleme izni verilemedi');

  // Varsayılan Blaze bedeliyle hem kazanma hem kaybetme sunucuya duyurulur.
  await spawn(bots, pos);
  await open(ali, pos);
  await ali.clickWindow(31, 0, 0);
  await waitFor(() => bots.every(b => hasBar(b, 'Ali')) && rows().length === 1, 'Genel duyuru gelmedi');
  const started = Date.now(), original = ali.bossBars[0].entityUUID;
  H.check('Tek ücretli Blaze denemesi', rows()[0].includes(' | BLAZE | cost=25000.00 | ') &&
    / (SUCCESS|FAIL_DESTROY)$/.test(rows()[0]) && await balance(ali) === 75000);
  await preview(veli, 'rare');
  H.check('İlk önizlemede iki çubuk', veli.bossBars.length === 2 && hasBar(veli, 'Ali'));
  await preview(veli, 'fail');
  await preview(veli, 'win');
  if (Date.now() - started > 4500) throw new Error('Önizlemeler çubuk süresine yetişmedi');
  H.check('Diğer oyuncunun genel çubuğu erken kalkmadı', ali.bossBars.length === 1 &&
    ali.bossBars[0].entityUUID === original && ali.created.length === 1);
  H.check('Yönetici ekranında yalnızca son iki önizleme', veli.bossBars.length === 2 &&
    veli.bossBars.every(b => veli.created.slice(-2).includes(b.entityUUID)));
  const can = await H.joinBot('Can');
  await H.sleep(250);
  if (Date.now() - started > 6000) throw new Error('Üçüncü bot geç bağlandı');
  H.check('Sonradan girene yalnız genel duyuru gösterildi', can.bossBars.length === 1 && hasBar(can, 'Ali'));
  await waitFor(() => [ali, veli, can].every(b => b.bossBars.length === 0), 'Süre sonunda çubuk kaldı');
  H.check('Önizlemeler ödeme başlatmadı', rows().length === 1 && await balance(ali) === 75000 &&
    await balance(veli) === 100000);

  // İki yönetici aynı anda önizleme yaptığında diğerinin çubuğu kaybolmamalı.
  if (!await H.cmdWait('lp user Ali permission set sansspawner.admin true',
      /Set sansspawner\.admin to true for ali/i, 10000)) throw new Error('İkinci önizleme izni verilemedi');
  await preview(ali, 'rare');
  await preview(veli, 'win');
  await preview(veli, 'fail');
  H.check('İki yöneticinin özel çubukları birbirinden bağımsız', ali.bossBars.length === 1 &&
    hasBar(ali, 'Ali') && veli.bossBars.length === 2 && can.bossBars.length === 0);
  await reload();
  H.check('Yenileme tüm çubukları kaldırdı', [ali, veli, can].every(b => b.bossBars.length === 0));
  // Genel sınır ve en eski çubuğun kaldırılması önizlemelerden etkilenmemeli.
  const start = Date.now();
  for (let i = 0; i < 3; i++) {
    const count = ali.created.length;
    await waitFor(() => ali.blockAt(pos)?.name === 'air', 'Önceki blok kaldırılmadı');
    await spawn(bots, pos);
    await open(ali, pos);
    await ali.clickWindow(31, 0, 0);
    await waitFor(() => ali.created.length > count && rows().length === i + 2, 'Genel duyuru eksik');
    if (i === 1) await preview(veli, 'rare');
  }
  await H.sleep(300);
  if (Date.now() - start > 6000) throw new Error('Denemeler çubuk süresine yetişmedi');
  H.check('Yalnızca son iki genel duyuru kaldı', ali.bossBars.length === 2 &&
    ali.bossBars.every(b => ali.created.slice(-2).includes(b.entityUUID)) && can.bossBars.length === 2);
  H.check('Yönetici son önizlemeyi ve yeni genel çubuğu görüyor', veli.bossBars.length === 2 &&
    hasBar(veli, 'Veli') && hasBar(veli, 'Ali'));
  H.check('Dört deneme için doğru bakiye', rows().length === 4 && await balance(ali) === 0 &&
    await balance(veli) === 100000);
  await reload();
  H.check('Genel ve özel çubuklar birlikte temizlendi', [ali, veli, can].every(b => b.bossBars.length === 0));
  for (const bot of [ali, veli, can]) bot.quit();
  await H.stopServer();
  process.exit(H.summary() ? 1 : 0);
})().catch(async e => { console.error(e); await H.stopServer(); process.exit(2); });
