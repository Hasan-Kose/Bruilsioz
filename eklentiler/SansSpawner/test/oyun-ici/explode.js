// Patlama koruması: doğal spawner TNT'den sağ çıkar, oyuncu spawner'ı (vanilla gibi) yok olur;
// ayar kapatılınca doğal spawner da yok olur.
const H = require('./harness');
const fs = require('fs');
const CFG = process.env.SRV + '/plugins/SansSpawner/config.yml';

async function isSpawner(x, y, z) {
  const l = await H.cmdWait(`execute if block ${x} ${y} ${z} minecraft:spawner`, /Test (passed|failed)/);
  return !!l && /passed/.test(l);
}

async function boom() {
  H.cmd('setblock 0 -60 10 minecraft:spawner{SpawnData:{entity:{id:"minecraft:zombie"}}}');
  H.cmd('setblock 2 -60 10 minecraft:spawner{SpawnData:{entity:{id:"minecraft:zombie"}},PublicBukkitValues:{"sansspawner:player_placed":1b}}');
  await H.sleep(500);
  H.cmd('summon minecraft:tnt 1 -60 10 {fuse:1}');
  await H.sleep(2000);
}

(async () => {
  await H.startServer();
  H.cmd('gamerule doMobSpawning false');
  H.cmd('forceload add 0 10');
  await H.sleep(500);

  await boom();
  H.check('koruma açık: doğal spawner yerinde', await isSpawner(0, -60, 10));
  H.check('koruma açık: oyuncu spawner\'ı patladı', !(await isSpawner(2, -60, 10)));

  fs.writeFileSync(CFG, fs.readFileSync(CFG, 'utf8').replace('protect-natural-from-explosions: true', 'protect-natural-from-explosions: false'));
  await H.cmdWait('sansspawner reload', /yenilendi/);
  H.cmd('setblock 0 -60 10 minecraft:air');
  await boom();
  H.check('koruma kapalı: doğal spawner patladı', !(await isSpawner(0, -60, 10)));

  await H.stopServer();
  process.exit(H.summary() ? 1 : 0);
})().catch(async e => { console.error(e); await H.stopServer(); process.exit(2); });
