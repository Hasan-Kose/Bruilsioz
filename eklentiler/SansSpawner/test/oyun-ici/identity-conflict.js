// Yalnızca boş, yerel test dünyasında yapay kimliklerle çalışır.
const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');
const H = require('./harness');
const srv = process.env.SRV;
const dir = path.join(srv, 'plugins/SansSpawner');
const interrupted = process.env.INTERRUPTED_WRITE_TEST === '1';
const snapshot = path.join(dir, 'recent-placements.bin');
const crash = interrupted || process.env.CRASH_TEST === '1';
const restart = crash || process.env.RESTART_TEST === '1';
const noAudit = process.env.NO_AUDIT === '1';
const warnings = () => H.lines.filter(line => line.includes('Spawner kimliği çakışması'));
const A = new H.Vec3(3, -60, 0);
const B = new H.Vec3(0, -60, 3);
const C = new H.Vec3(-3, -60, 0);
const coords = p => [p.x, p.y, p.z].join(' ');

function check(label, value) {
  H.check(label, value);
  if (!value) throw new Error(label);
}

async function verify(p, key) {
  const data = await H.cmdWait('data get block ' + coords(p), /following block data|not a block entity/);
  check('Blok kimliği ve türü korundu ' + coords(p),
    data?.match(/"sansspawner:spawner_id":\s*"([^"]+)"/)?.[1] === key && data.includes('minecraft:zombie'));
}

async function place(bot, p, key) {
  const tags = '{"sansspawner:spawner_id":"' + key + '","sansspawner:mob":"minecraft:zombie"}';
  await H.cmdWait('minecraft:give Ali minecraft:spawner[minecraft:custom_data={PublicBukkitValues:' +
    tags + '}] 1', /Gave|Unknown|Expected/);
  await H.sleep(400);
  const item = bot.inventory.items().find(i => i.name === 'spawner');
  if (!item) throw new Error('Deneme eşyası verilmedi');
  await bot.equip(item, 'hand');
  await bot.placeBlock(bot.blockAt(p.offset(0, -1, 0)), new H.Vec3(0, 1, 0));
  await H.sleep(400);
  await verify(p, key);
}

(async () => {
  const props = fs.readFileSync(path.join(srv, 'server.properties'), 'utf8');
  if (!/^server-ip=127\.0\.0\.1$/m.test(props) || !/^level-name=world$/m.test(props) ||
      fs.existsSync(path.join(srv, 'world')) || fs.existsSync(dir)) throw new Error('Boş yerel sunucu gerekli');
  if (interrupted && noAudit) throw new Error('Yarım kayıt testi için günlük açık olmalı');
  if (noAudit) {
    const config = fs.readFileSync(path.resolve(__dirname, '../../src/main/resources/config.yml'), 'utf8');
    const disabled = config.replace(/^(audit-log:\r?\n  enabled: )true$/m, '$1false');
    if (disabled === config) throw new Error('Varsayılan günlük ayarı bulunamadı');
    fs.mkdirSync(dir);
    fs.writeFileSync(path.join(dir, 'config.yml'), disabled, { flag: 'wx' });
  }
  const first = randomUUID(), other = randomUUID();
  await H.startServer();
  let bot = await H.joinBot('Ali');
  H.cmd('minecraft:gamemode survival Ali');
  H.cmd('minecraft:tp Ali 0.5 -60 0.5');
  for (const p of [A, B, C]) H.cmd('minecraft:setblock ' + coords(p.offset(0, -1, 0)) + ' minecraft:stone');
  await H.sleep(1200);
  await place(bot, A, first);
  let older, committed;
  if (interrupted) {
    const end = Date.now() + 30000;
    while (!fs.existsSync(snapshot) && Date.now() < end) await H.sleep(200);
    check('İlk konum arka planda kaydedildi', fs.existsSync(snapshot));
    older = fs.readFileSync(snapshot);
  }
  H.cmd('minecraft:setblock ' + coords(A) + ' air');
  await H.sleep(400);
  await place(bot, A, other);
  await place(bot, B, first);
  check('Eski konum başka kimliğe aitken uyarı yok', warnings().length === 0);
  if (restart) {
    bot.quit();
    await H.sleep(500);
    if (crash) {
      check('Geçici dünya diske kaydedildi',
        !!await H.cmdWait('minecraft:save-all flush', /Saved the game/, 30000));
      // 200 ticklik kayıt aralığına pay bırak. Kapatma kancaları çalışmaz.
      await H.sleep(13000);
      await H.crashServer();
      check('Ani kapanışta konum dosyası günlük ayarıyla uyumlu',
        fs.existsSync(path.join(dir, 'recent-placements.bin')) === !noAudit);
    } else {
      await H.stopServer();
    }
    if (interrupted) {
      // Eski sürümde ilk kimlik A konumunda, son başarılı kayıtta B konumunda.
      committed = fs.readFileSync(snapshot);
      check('İki farklı kayıt oluştu', !committed.equals(older));
      fs.writeFileSync(path.join(dir, 'recent-placements-101.tmp'), older, { flag: 'wx' });
      fs.writeFileSync(path.join(dir, 'recent-placements-102.tmp'),
        committed.subarray(0, Math.floor(committed.length / 2)), { flag: 'wx' });
    }
    await H.startServer();
    bot = await H.joinBot('Ali');
    H.cmd('minecraft:tp Ali 0.5 -60 0.5');
    await H.sleep(1200);
    await verify(A, other);
    await verify(B, first);
    if (interrupted) {
      check('Geçici dosyalar son sağlam kaydı değiştirmedi', committed.equals(fs.readFileSync(snapshot)));
    }
    check('Yeniden açılış tek başına uyarı üretmedi', !warnings().length);
  }
  await place(bot, C, first);
  await verify(A, other);
  await verify(B, first);
  check('Envanterde fazladan spawner yok', !bot.inventory.items().some(i => i.name === 'spawner'));
  bot.quit();
  await H.sleep(500);
  await H.stopServer();
  check('Konum dosyası sadece günlük açıkken oluştu',
    fs.existsSync(path.join(dir, 'recent-placements.bin')) === !noAudit);
  if (interrupted) {
    check('Yeni yerleştirme kapanışta kaydedildi', !committed.equals(fs.readFileSync(snapshot)));
  }
  const audit = path.join(dir, 'logs/spawner-identities.log');
  if (noAudit) {
    check('Günlük kapalıyken kimlik kaydı ve uyarı yok', !fs.existsSync(audit) && !warnings().length);
  } else {
    const rows = fs.readFileSync(audit, 'utf8').trim().split(/\r?\n/);
    check('Yalnızca dört yerleştirme kaydı', rows.length === 4 && rows.every(row => row.includes(' | PLACE | ')));
    const alerts = warnings();
    check('Tek uyarıda doğru UUID ve iki etkin konum', alerts.length === 1 &&
      [first, 'world ' + coords(B), 'world ' + coords(C)].every(value => alerts[0].includes(value)));
  }
  check('Ekonomi kaydı oluşmadı', !fs.existsSync(path.join(dir, 'logs/spawner-transactions.log')));
  process.exit(H.summary() ? 1 : 0);
})().catch(async e => { console.error(e); await H.stopServer(); process.exit(2); });
