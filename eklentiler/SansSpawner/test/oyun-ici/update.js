// 1.0.0 → 1.2.1 dosya güncellemesi: yedek, değer koruma, eksik alan, metin yenileme, sürüm komutu.
const H = require('./harness');
const fs = require('fs');
const D = process.env.SRV + '/plugins/SansSpawner/';
const rd = f => fs.existsSync(D + f) ? fs.readFileSync(D + f, 'utf8') : '';
(async () => {
  await H.startServer();
  for (const f of ['config.yml', 'spawners.yml', 'messages.yml'])
    H.check(f + ' yedeklendi (.v1.bak)', fs.existsSync(D + f + '.v1.bak'));
  const c = rd('config.yml');
  H.check('config: sürüm 3', /^file-version: 3$/m.test(c));
  H.check('config: kendi değerler korundu', /fail-mode: COOLDOWN|fail-mode: "COOLDOWN"/.test(c) && /max-total-chance: 77/.test(c), c.slice(0, 600));
  H.check('config: yeni bölümler eklendi', /^announcements:/m.test(c) && /^sounds:/m.test(c) && /max-concurrent: 2/.test(c) && /^  rare:/m.test(c) && /^  fail:/m.test(c) && /^  title:/m.test(c) && /announce-bypass: false/.test(c));
  H.check('config: açıklamalar geldi', /# Dosya sürümü/.test(c) && /# Başarısız denemede ne olur\?/.test(c));
  const s = rd('spawners.yml');
  H.check('spawners: fiyatlar korundu', /ZOMBIE:[\s\S]*cost: 1234/.test(s) && /CAVE_SPIDER:[\s\S]*cost: 7777/.test(s), s);
  H.check('spawners: eksik alan eklendi', /ZOMBIE:[^]*?broadcast-on-win: true[^]*?CAVE_SPIDER/.test(s), s);
  H.check('spawners: isteğe bağlı alan eklenmedi', !/silk-bonus/.test(s), s);
  H.check('spawners: kendi değer ezilmedi', /CAVE_SPIDER:[\s\S]*broadcast-on-win: false/.test(s));
  H.check('spawners: yeni tür eklenmedi', !/^COW:/m.test(s) && /^file-version: 2$/m.test(s), s);
  H.check('2 tür yüklendi', H.lines.some(l => /2 spawner türü yüklendi/.test(l)));
  const m = rd('messages.yml');
  H.check('messages: yenisi yazıldı', /^file-version: 4$/m.test(m) && /ɢʀᴀɪɴʟᴏʀᴅ/.test(m) && !/ESKI/.test(m));
  H.check('messages: eski metin yedekte', /ESKI METIN/.test(rd('messages.yml.v1.bak')));
  H.check('konsolda üç güncelleme notu', H.lines.some(l => /config\.yml 1 → 3 sürümüne güncellendi/.test(l)) && H.lines.some(l => /spawners\.yml 1 → 2 sürümüne güncellendi/.test(l)) &&
    H.lines.some(l => /messages\.yml 1 → 4 sürümüne güncellendi/.test(l)));
  const out = await H.cmdWait('sansspawner version', /ᴇᴋᴏɴᴏᴍɪ ›/);
  const blk = H.lines.slice(-8).join('\n');
  H.check('sürüm komutu: eklenti', /süʀüᴍ › Eklenti 1\.2\.1 çalışıyor\./.test(blk), blk);
  H.check('sürüm komutu: dosyalar', /config v3, spawners v2, messages v4\./.test(blk), blk);
  H.check('sürüm komutu: tür sayısı', /Yüklü spawner türü 2\./.test(blk), blk);
  await H.stopServer();
  // İkinci açılış: aynı sürüm, dokunulmaz
  const before = fs.readdirSync(D).filter(f => f.endsWith('.bak')).length;
  const mark = H.lines.length;
  await H.startServer();
  H.check('ikinci açılışta güncelleme yok', !H.lines.slice(mark).some(l => /sürümüne güncellendi/.test(l)) &&
    fs.readdirSync(D).filter(f => f.endsWith('.bak')).length === before);
  await H.stopServer();
  // Daha yeni dosya: dokunulmaz, uyarı
  fs.writeFileSync(D + 'messages.yml', rd('messages.yml').replace(/^file-version: 4$/m, 'file-version: 9'));
  await H.startServer();
  H.check('yeni sürüm dosyaya dokunulmadı', /^file-version: 9$/m.test(rd('messages.yml')) &&
    H.lines.some(l => /messages\.yml sürümü \(9\) eklentinin bildiğinden \(4\) yeni/.test(l)));
  await H.stopServer();
  process.exit(H.summary() ? 1 : 0);
})().catch(async e => { console.error(e); await H.stopServer(); process.exit(2); });
