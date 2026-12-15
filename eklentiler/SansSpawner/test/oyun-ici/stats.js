// İstatistik sayaçları, /sansspawner stats ve PlaceholderAPI yer tutucuları; yeniden başlatmada kalıcılık.
const fs = require('fs'), path = require('path');
const H = require('./harness');
const { Vec3 } = H;
const CFG = path.join(process.env.SRV, 'plugins/SansSpawner/config.yml');
const SPW = path.join(process.env.SRV, 'plugins/SansSpawner/spawners.yml');
async function openMenu(bot, p) {
  bot.setControlState('sneak', true); await H.sleep(300);
  const win = new Promise(r => { bot.once('windowOpen', r); setTimeout(() => r(null), 2500); });
  await bot.lookAt(p.offset(0.5, 0.5, 0.5), true);
  await bot.activateBlock(bot.blockAt(p)).catch(() => {});
  const w = await win; bot.setControlState('sneak', false); return w;
}
async function attempt(bot, p) {
  H.cmd('setblock 0 -60 2 minecraft:air');
  H.cmd('setblock 0 -60 2 minecraft:spawner{SpawnData:{entity:{id:"minecraft:zombie"}}}');
  await H.sleep(600);
  const w = await openMenu(bot, p);
  if (w) { await bot.clickWindow(31, 0, 0).catch(() => {}); await H.sleep(700); }
  return !!w;
}
async function chance(v) {
  fs.writeFileSync(SPW, fs.readFileSync(SPW, 'utf8').replace(/(ZOMBIE:\n(?:.*\n)*?\s+chance: )[\d.]+/, `$1${v}`));
  fs.writeFileSync(CFG, fs.readFileSync(CFG, 'utf8').replace(/max-total-chance: [\d.]+/, 'max-total-chance: 100.0'));
  await H.cmdWait('sansspawner reload', /yenilendi/);
}
const papi = async ph => { const l = await H.cmdWait(`papi parse Ali ${ph}`, /INFO\]: (?!\[Essentials\]|CONSOLE)/, 4000); return l ? l.replace(/^.*INFO\]: /, '').trim() : null; };

(async () => {
  await H.startServer();
  const ali = await H.joinBot('Ali');
  await H.sleep(1000);
  H.cmd('deop Ali'); H.cmd('gamemode survival Ali'); H.cmd('eco set Ali 100000'); H.cmd('tp Ali 0.5 -60 0.5 0 0');
  await H.sleep(800);
  const p = new Vec3(0, -60, 2);
  H.check('boş istatistik mesajı', await H.cmdWait('sansspawner stats', /zarı atılmış bir deneme yok/));
  await chance(100);
  H.check('deneme 1 (başarı)', await attempt(ali, p));
  H.check('deneme 2 (başarı)', await attempt(ali, p));
  await chance(0);
  H.check('deneme 3 (başarısız)', await attempt(ali, p));
  H.cmd('eco set Ali 10'); await H.sleep(300);
  H.check('deneme 4 (yetersiz bakiye, sayılmamalı)', await attempt(ali, p));
  await H.sleep(500);

  let from = H.lines.length;
  let l = await H.cmdWait('sansspawner stats', /Zombi Spawnerı › 3 deneme, %66,7 başarı\./);
  H.check('stats: tür satırı', l, l);
  l = await H.waitLine(/2 kez tuttu, 15\.000 ⛃ akçe eridi\./, 2000, from);
  H.check('stats: tür ikinci satırı', l, l);
  from = H.lines.length;
  l = await H.cmdWait('sansspawner stats Ali', /Ali › 3 deneme, %66,7 başarı\./);
  H.check('stats: oyuncu satırı', l, l);
  l = await H.waitLine(/2 kez tuttu, 15\.000 ⛃ akçe harcadı\./, 2000, from);
  H.check('stats: oyuncu ikinci satırı', l, l);
  H.check('papi attempts = 3', await papi('%sansspawner_attempts%') === '3');
  H.check('papi successes = 2', await papi('%sansspawner_successes%') === '2');
  H.check('papi rate = 66,7', await papi('%sansspawner_rate%') === '66,7');
  H.check('papi spent = 15.000', await papi('%sansspawner_spent%') === '15.000');
  H.check('papi spent_raw = 15000.00', await papi('%sansspawner_spent_raw%') === '15000.00');
  H.check('papi server_attempts = 3', await papi('%sansspawner_server_attempts%') === '3');
  H.check('papi cost_BLAZE = 25.000', await papi('%sansspawner_cost_BLAZE%') === '25.000');
  H.check('papi chance_blaze = 30', await papi('%sansspawner_chance_blaze%') === '30');
  ali.quit(); await H.sleep(500);
  await H.stopServer();

  // Yeniden başlat: sayaçlar korunmalı
  await H.startServer();
  l = await H.cmdWait('sansspawner stats', /ᴛᴏᴘʟᴀᴍ ›/);
  H.check('yeniden başlatma sonrası toplam korunuyor', l && /3 deneme, %66,7 başarı/.test(l), l);
  await H.stopServer();
  process.exit(H.summary() ? 1 : 0);
})().catch(async e => { console.error(e); await H.stopServer(); process.exit(2); });
