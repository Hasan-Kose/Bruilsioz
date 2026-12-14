// Eski config.yml'deki spawners bölümü spawners.yml'e taşınır, fiyatlar korunur.
const H = require('./harness');
const fs = require('fs');
(async () => {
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
  await H.stopServer();
  process.exit(H.summary() ? 1 : 0);
})().catch(async e => { console.error(e); await H.stopServer(); process.exit(2); });
