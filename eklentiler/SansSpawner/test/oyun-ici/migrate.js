// Eski config.yml'deki spawners bölümü spawners.yml'e taşınır, fiyatlar korunur.
const H = require('./harness');
const fs = require('fs');

// Dosyaya taşınan değerleri ikinci açılışta oyuncuya sunulan teklifle karşılaştır.
async function checkOffer(bot, type, name, cost, base) {
  const pos = new H.Vec3(0, -60, 2);
  H.cmd('minecraft:setblock 0 -60 2 air');
  H.cmd(`minecraft:setblock 0 -60 2 minecraft:spawner{SpawnData:{entity:{id:"minecraft:${type}"}}}`);
  await H.sleep(500);
  bot.setControlState('sneak', true);
  await H.sleep(300);
  await bot.lookAt(pos.offset(0.5, 0.5, 0.5), true);
  const menu = new Promise(resolve => {
    const timer = setTimeout(() => resolve(null), 4000);
    bot.once('windowOpen', w => { clearTimeout(timer); resolve(w); });
  });
  await bot.activateBlock(bot.blockAt(pos));
  const w = await menu;
  bot.setControlState('sneak', false);
  if (!w || w.inventoryStart !== 45) throw new Error(name + ' için menü açılmadı');
  const lore = slot => w.slots[slot].customLore.map(H.text).join(' ');
  H.check(type + ' özel adı', H.text(w.title).includes(name), H.text(w.title));
  H.check(type + ' bedeli', lore(10).includes(`Bir deneme ${cost} ⛃ akçe tutar.`), lore(10));
  H.check(type + ' temel şansı', lore(11).includes(`Bonussuz kazanma payı %${base}.`), lore(11));
  await bot.clickWindow(40, 0, 0);
  await H.sleep(400);
  H.check(type + ' vazgeçince blok korundu', !bot.currentWindow && bot.blockAt(pos).name === 'spawner');
}

(async () => {
  const props = fs.readFileSync(process.env.SRV + '/server.properties', 'utf8');
  if (!/^server-ip=127\.0\.0\.1$/m.test(props) || fs.existsSync(process.env.SRV + '/world')) {
    throw new Error('Yalnızca 127.0.0.1 üzerinde boş bir test sunucusu kullanın');
  }
  await H.startServer();
  const f = process.env.SRV + '/plugins/SansSpawner/spawners.yml';
  H.check('spawners.yml oluştu', fs.existsSync(f));
  const y = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '';
  H.check('eski fiyatlar taşındı', /ZOMBIE:[\s\S]*cost: 1234/.test(y) && /BLAZE:[\s\S]*cost: 99999/.test(y), y);
  H.check('konsolda taşıma notu', H.lines.some(l => /spawners\.yml dosyasına taşındı \(2 tür\)/.test(l)));
  H.check('2 tür yüklendi', H.lines.some(l => /2 spawner türü yüklendi/.test(l)));
  await H.stopServer();
  // İkinci açılış: spawners.yml artık esas; tekrar taşıma yok
  await H.startServer();
  H.check('ikinci açılışta taşıma yok', H.lines.filter(l => /taşındı/.test(l)).length === 1);
  H.check('İkinci açılışta tür dosyası aynı', fs.readFileSync(f, 'utf8') === y);
  const ali = await H.joinBot('Ali');
  H.cmd('deop Ali');
  H.cmd('gamemode survival Ali');
  H.cmd('minecraft:tp Ali 0.5 -60 0.5 0 0');
  await H.sleep(1100);
  await checkOffer(ali, 'zombie', 'Eski Zombi', '1.234', 42);
  await checkOffer(ali, 'blaze', 'Eski Blaze', '99.999', 5);
  ali.quit();
  await H.sleep(500);
  await H.stopServer();
  process.exit(H.summary() ? 1 : 0);
})().catch(async e => { console.error(e); await H.stopServer(); process.exit(2); });
