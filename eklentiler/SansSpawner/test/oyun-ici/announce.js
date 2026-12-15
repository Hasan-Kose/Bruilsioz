// Kazanım duyurusu ve BossBar: sohbet duyurusu, kapsam (GLOBAL/PLAYER), süre, animasyon,
// en fazla eşzamanlı çubuk, reload'da temizlik, broadcast-on-win ve bypass; nadir kazanım,
// kaybetme duyurusu, başlık, önizleme komutu, sonradan girene çubuk.
const H = require('./harness');
const { Vec3 } = H;
const fs = require('fs');
const path = require('path');
const CFG = path.join(process.env.SRV, 'plugins/SansSpawner/config.yml');
const SPW = path.join(process.env.SRV, 'plugins/SansSpawner/spawners.yml');
let cfgBase, spwBase;
async function setup(cfgEdits = [], spwEdits = []) {
  let c = cfgBase, s = spwBase;
  for (const [re, v] of cfgEdits) c = c.replace(re, v);
  for (const [re, v] of spwEdits) s = s.replace(re, v);
  fs.writeFileSync(CFG, c); fs.writeFileSync(SPW, s);
  await H.cmdWait('sansspawner reload', /yenilendi/);
}
const base = [[/max-total-chance: [\d.]+/, 'max-total-chance: 100.0']];
const sure = [[/(ZOMBIE:\n(?:.*\n)*?\s+chance: )[\d.]+/, '$1100.0'], [/(COW:\n(?:.*\n)*?\s+chance: )[\d.]+/, '$1100.0']];

function track(bot) {
  bot.bars = new Map(); bot.barLog = [];
  bot.on('bossBarCreated', b => { bot.bars.set(b.entityUUID, b); bot.barLog.push(['+', Date.now(), H.text(b.title), b.color, b.health]); });
  bot.on('bossBarDeleted', b => { bot.bars.delete(b.entityUUID); bot.barLog.push(['-', Date.now()]); });
  bot.on('bossBarUpdated', b => { bot.barLog.push(['~', Date.now(), b.health, b.color]); });
  bot.titles = [];
  bot.on('title', (t, type) => bot.titles.push((type || '') + ':' + (typeof t === 'string' ? t : H.text(t))));
}
const titleText = bot => bot.titles.join(' | ');

async function win(bot, mob = 'zombie', x = 0) {
  H.cmd(`setblock ${x} -60 2 minecraft:air`);
  H.cmd(`setblock ${x} -60 2 minecraft:spawner{SpawnData:{entity:{id:"minecraft:${mob}"}}}`);
  await H.sleep(500);
  bot.setControlState('sneak', true); await H.sleep(250);
  const wp = new Promise(r => { bot.once('windowOpen', r); setTimeout(() => r(null), 3000); });
  await bot.activateBlock(bot.blockAt(new Vec3(x, -60, 2))).catch(() => {});
  const w = await wp;
  bot.setControlState('sneak', false);
  if (!w) return false;
  await bot.clickWindow(31, 0, 0).catch(() => {});
  await H.sleep(600);
  return true;
}

(async () => {
  await H.startServer();
  cfgBase = fs.readFileSync(CFG, 'utf8'); spwBase = fs.readFileSync(SPW, 'utf8');
  H.cmd('gamerule doMobSpawning false'); H.cmd('gamerule spawnerBlocksWork false');
  const ali = await H.joinBot('Ali'); const veli = await H.joinBot('Veli');
  track(ali); track(veli);
  await H.sleep(1000);
  for (const n of ['Ali', 'Veli']) { H.cmd(`gamemode survival ${n}`); H.cmd(`deop ${n}`); H.cmd(`eco set ${n} 1000000`); }
  H.cmd('minecraft:tp Ali 0.5 -60 0.5 0 30'); H.cmd('minecraft:tp Veli 5.5 -60 0.5 0 0');
  await H.sleep(800);

  // 1) Varsayılan: GLOBAL, 7 sn, animasyonlu, sarı
  await setup(base, sure);
  let from = veli.chatLog.length;
  H.check('kazanıldı', await win(ali));
  const ann = veli.chatLog.slice(from).join(' || ');
  H.check('duyuru diğer oyuncuya gitti', /ɢʀᴀɪɴʟᴏʀᴅ › Ali, %100 şansla\n {21}Zombi Spawnerı kazandı\. \(✔\)/.test(ann), JSON.stringify(ann));
  await H.sleep(300);
  H.check('GLOBAL: Veli çubuğu görüyor', veli.bars.size === 1, veli.bars.size);
  H.check('GLOBAL: Ali çubuğu görüyor', ali.bars.size === 1, ali.bars.size);
  const created = veli.barLog.find(e => e[0] === '+');
  H.check('çubuk başlığı', created && /Ali › Zombi Spawnerı › %100 şᴀɴsʟᴀ ᴋᴀᴢᴀɴᴅı/.test(created[2]), created && created[2]);
  H.check('çubuk rengi sarı', created && created[3] === 'yellow', created && created[3]);
  await H.sleep(2000);
  const ups = veli.barLog.filter(e => e[0] === '~').map(e => e[2]);
  H.check('animasyon: çubuk azalıyor', ups.length >= 10 && ups[ups.length - 1] < 0.8 && ups.every((v, i) => i === 0 || v <= ups[i - 1]), ups.length + ' ' + ups.slice(-3));
  await H.sleep(5500);
  H.check('7 sn sonra çubuk kalktı', veli.bars.size === 0 && ali.bars.size === 0, veli.bars.size);

  // 2) PLAYER kapsamı, animasyonsuz, 2 sn
  await setup([...base, [/scope: "GLOBAL"/, 'scope: "PLAYER"'], [/animate-progress: true/, 'animate-progress: false'], [/duration-seconds: 7/, 'duration-seconds: 2'], [/color: "YELLOW"/, 'color: "PURPLE"']], sure);
  veli.barLog.length = 0; ali.barLog.length = 0;
  H.check('kazanıldı (PLAYER)', await win(ali));
  await H.sleep(300);
  H.check('PLAYER: Veli çubuk görmüyor', veli.bars.size === 0);
  H.check('PLAYER: Ali görüyor, mor', ali.bars.size === 1 && [...ali.bars.values()][0].color === 'purple', ali.bars.size);
  H.check('animasyonsuz: güncelleme yok', ali.barLog.filter(e => e[0] === '~').length === 0);
  await H.sleep(2300);
  H.check('2 sn sonra kalktı', ali.bars.size === 0);

  // 3) max-concurrent 2: üç hızlı kazanç → en çok 2 çubuk
  await setup([...base, [/duration-seconds: 7/, 'duration-seconds: 30']], sure);
  for (const x of [0, 1, -1]) await win(ali, 'zombie', x);
  await H.sleep(400);
  H.check('en fazla 2 çubuk', veli.bars.size === 2, veli.bars.size);

  // 4) reload açık çubukları temizler
  await H.cmdWait('sansspawner reload', /yenilendi/);
  await H.sleep(400);
  H.check('reload sonrası çubuk yok', veli.bars.size === 0 && ali.bars.size === 0, veli.bars.size + '/' + ali.bars.size);

  // 5) broadcast-on-win: false (COW varsayılanı) → duyuru da çubuk da yok
  await setup(base, sure);
  from = veli.chatLog.length;
  H.check('inek kazanıldı', await win(ali, 'cow'));
  await H.sleep(400);
  H.check('inek: duyuru yok', !/şansla/.test(veli.chatLog.slice(from).join(' ')));
  H.check('inek: çubuk yok', veli.bars.size === 0);

  // 6) announcements.broadcast.enabled: false → sohbet yok, çubuk var
  await setup([...base, [/broadcast:\n    enabled: true/, 'broadcast:\n    enabled: false']], sure);
  from = veli.chatLog.length;
  await win(ali);
  await H.sleep(300);
  H.check('broadcast kapalı: sohbet yok', !/şansla/.test(veli.chatLog.slice(from).join(' ')));
  H.check('broadcast kapalı: çubuk var', veli.bars.size === 1);

  // 7) OP bypass kazancı duyurulmaz
  await setup(base, sure);
  await H.sleep(300);
  H.cmd('op Ali'); await H.sleep(300);
  from = veli.chatLog.length;
  await win(ali);
  await H.sleep(300);
  H.check('bypass: duyuru yok', !/şansla/.test(veli.chatLog.slice(from).join(' ')) && veli.bars.size === 0);
  H.check('bypass: yöneticiye not', await H.waitChat(ali, /Yetkili alımı şans sayılmaz, duyurulmadı\. \(ℹ\)/, 1500, 0), ali.chatLog.slice(-4).join(' || '));

  // 8) Önizleme komutu: yalnızca yazan görür
  from = veli.chatLog.length; let fromA = ali.chatLog.length; ali.titles.length = 0;
  ali.chat('/sansspawner announce rare blaze');
  H.check('önizleme: not', await H.waitChat(ali, /Bu önizlemeyi yalnızca siz görüyorsunuz/, 3000, fromA));
  H.check('önizleme: nadir sohbet', await H.waitChat(ali, /ɴᴀᴅɪʀ › Ali, %5 şansla\n {21}Blaze Spawnerı kazandı\. \(✔\)/, 3000, fromA), ali.chatLog.slice(fromA).join(' || '));
  await H.sleep(600);
  H.check('önizleme: Ali mor çubuk', [...ali.bars.values()].some(b => /ɴᴀᴅɪʀ ᴋᴀᴢᴀɴıᴍ › Ali › Blaze Spawnerı › %5/.test(H.text(b.title))), [...ali.bars.values()].map(b => H.text(b.title)).join(' | '));
  H.check('önizleme: Veli hiçbir şey görmüyor', veli.bars.size === 0 && !/ɴᴀᴅɪʀ/.test(veli.chatLog.slice(from).join(' ')));
  H.check('önizleme: başlık', /ɴᴀᴅɪʀ ᴋᴀᴢᴀɴıᴍ/.test(titleText(ali)), titleText(ali));
  fromA = ali.chatLog.length;
  ali.chat('/sansspawner announce fail');
  H.check('önizleme: kaybetme sohbeti', await H.waitChat(ali, /Ali, %\d+ şansı tutturamadı\.\n {21}Blaze Spawnerı parçalandı\. \(✘\)/, 3000, fromA), ali.chatLog.slice(fromA).join(' || '));
  await H.sleep(500);
  H.check('önizleme: kırmızı çubuk', [...ali.bars.values()].some(b => b.color === 'red' && /şᴀɴs ᴛᴜᴛᴍᴀᴅı/.test(H.text(b.title))));
  fromA = ali.chatLog.length;
  ali.chat('/sansspawner announce bogus');
  H.check('önizleme: hatalı tür kullanımı', await H.waitChat(ali, /ᴋᴜʟʟᴀɴıᴍ › \/sansspawner announce \[win\|rare\|fail\] \[mob\]\./, 3000, fromA));
  H.cmd('deop Ali'); await H.sleep(300);

  // 9) Nadir kazanım (max-chance 100 → %100 de nadir): mor, nabız, herkese
  await setup([...base, [/max-chance: [\d.]+/, 'max-chance: 100.0']], sure);
  from = veli.chatLog.length; veli.barLog.length = 0; ali.titles.length = 0;
  H.check('nadir kazanıldı', await win(ali));
  H.check('nadir: Veli sohbette görüyor', await H.waitChat(veli, /ɴᴀᴅɪʀ › Ali, %100 şansla\n {21}Zombi Spawnerı kazandı\. \(✔\)/, 2000, from), veli.chatLog.slice(from).join(' || '));
  await H.sleep(1500);
  const rc = veli.barLog.find(e => e[0] === '+');
  H.check('nadir: mor çubuk', rc && rc[3] === 'purple' && /ɴᴀᴅɪʀ ᴋᴀᴢᴀɴıᴍ/.test(rc[2]), rc && rc.slice(2, 4));
  const cols = new Set(veli.barLog.filter(e => e[0] === '~').map(e => e[3]));
  H.check('nadir: renk nabzı (mor ↔ pembe)', cols.has('pink') && cols.has('purple'), [...cols].join(','));
  H.check('nadir: kazanana başlık', /ɴᴀᴅɪʀ ᴋᴀᴢᴀɴıᴍ/.test(titleText(ali)) && /Zombi Spawnerı sizin/.test(titleText(ali)), titleText(ali));
  // nadir kazanım broadcast-on-win:false türünde de duyurulur
  from = veli.chatLog.length;
  await win(ali, 'cow');
  H.check('nadir: inek de duyuruldu', await H.waitChat(veli, /ɴᴀᴅɪʀ › Ali/, 2000, from));

  // 10) Normal kazanımda başlık
  await setup(base, sure);
  ali.titles.length = 0;
  await win(ali); await H.sleep(300);
  H.check('kazanım başlığı', /şᴀɴs ʏᴀᴠᴇʀ ɢɪᴛᴛɪ/.test(titleText(ali)) && /Zombi Spawnerı artık sizin\./.test(titleText(ali)), titleText(ali));

  // 11) Kaybetme: min-cost altında duyuru yok (zombi 5.000 < 10.000), başlık var
  const lose = [[/(ZOMBIE:\n(?:.*\n)*?\s+chance: )[\d.]+/, '$10.0']];
  await setup(base, lose);
  from = veli.chatLog.length; ali.titles.length = 0; veli.barLog.length = 0;
  await win(ali); await H.sleep(500);
  H.check('kaybetme: ucuz deneme duyurulmadı', !/tutturamadı/.test(veli.chatLog.slice(from).join(' ')) && veli.bars.size === 0);
  H.check('kaybetme: başlık', /şᴀɴs ɢüʟᴍᴇᴅɪ/.test(titleText(ali)) && /Zombi Spawnerı parçalandı\./.test(titleText(ali)), titleText(ali));
  // min-cost 0 → duyurulur
  await setup([...base, [/min-cost: [\d.]+/, 'min-cost: 0.0']], lose);
  from = veli.chatLog.length; veli.barLog.length = 0;
  await win(ali); await H.sleep(500);
  H.check('kaybetme: sohbet duyurusu', /Ali, %0 şansı tutturamadı\.\n {21}Zombi Spawnerı parçalandı\. \(✘\)/.test(veli.chatLog.slice(from).join(' || ')), veli.chatLog.slice(from).join(' || '));
  const fc = veli.barLog.find(e => e[0] === '+');
  H.check('kaybetme: kırmızı çubuk', fc && fc[3] === 'red' && /Ali › Zombi Spawnerı › %0 şᴀɴs ᴛᴜᴛᴍᴀᴅı/.test(fc[2]), fc && fc.slice(2, 4));
  // fail.enabled: false
  await setup([...base, [/min-cost: [\d.]+/, 'min-cost: 0.0'], [/fail:\n    enabled: true/, 'fail:\n    enabled: false']], lose);
  from = veli.chatLog.length;
  await win(ali); await H.sleep(500);
  H.check('kaybetme kapalı: duyuru yok', !/tutturamadı/.test(veli.chatLog.slice(from).join(' ')));

  // 12) GLOBAL çubuk açıkken giren oyuncu da görür
  await setup([...base, [/duration-seconds: 7/, 'duration-seconds: 30']], sure);
  await win(ali); await H.sleep(300);
  const can = await H.joinBot('Can'); track(can);
  await H.sleep(1500);
  H.check('sonradan giren çubuğu görüyor', can.bossBars.length === 1 && /Ali › Zombi Spawnerı/.test(H.text(can.bossBars[0].title)), can.bossBars.length);
  can.quit();

  fs.writeFileSync(CFG, cfgBase); fs.writeFileSync(SPW, spwBase);
  ali.quit(); veli.quit(); await H.sleep(500);
  await H.stopServer();
  process.exit(H.summary() ? 1 : 0);
})().catch(async e => { console.error(e); await H.stopServer(); process.exit(2); });
