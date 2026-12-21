// Boş, yerel Paper dünyasında varsayılan Zombi Spawnerı ile iki bot ve gerçek yeniden başlatma.
const fs = require('fs');
const path = require('path');
const H = require('./harness');
const pos = new H.Vec3(0, -60, 2);
const audit = path.join(process.env.SRV, 'plugins/SansSpawner/logs/spawner-transactions.log');
const rows = () => fs.existsSync(audit) ? fs.readFileSync(audit, 'utf8').trim().split(/\r?\n/).filter(Boolean) : [];
const count = b => b.inventory.items().filter(i => i.name === 'spawner').reduce((n, i) => n + i.count, 0);
const drops = b => Object.values(b.entities).filter(e => e.name === 'item' && e.position.distanceTo(b.entity.position) < 5);
const blockData = () => H.cmdWait('data get block 3 -60 0', /has the following block data/);

async function balance() {
  const line = await H.cmdWait('balance Ali', /Balance of Ali: \$/);
  if (!line) throw new Error('Bakiye okunamadı');
  return Number(line.split('$').pop().replace(/,/g, ''));
}

async function join(name, x) {
  const bot = await H.joinBot(name);
  H.cmd(`minecraft:tp ${name} ${x} -60 0.5 0 0`);
  await H.sleep(1100);
  return bot;
}

async function attempt(bot) {
  H.cmd('setblock 0 -60 2 minecraft:spawner{SpawnData:{entity:{id:"minecraft:zombie"}}}');
  await H.sleep(500);
  bot.setControlState('sneak', true);
  await H.sleep(300);
  const menu = new Promise(resolve => {
    bot.once('windowOpen', resolve);
    setTimeout(() => resolve(null), 3000);
  });
  await bot.lookAt(pos.offset(0.5, 0.5, 0.5), true);
  await bot.activateBlock(bot.blockAt(pos));
  const w = await menu;
  bot.setControlState('sneak', false);
  if (!w || w.inventoryStart !== 45) throw new Error('Onay menüsü açılmadı');
  const from = bot.chatLog.length;
  await bot.clickWindow(31, 0, 0);
  await H.sleep(900);
  return bot.chatLog.slice(from).join(' ');
}

(async () => {
  await H.startServer();
  let ali = await join('Ali', 0.5);
  const veli = await join('Veli', 5.5);
  H.cmd('deop Ali'); H.cmd('deop Veli');
  H.cmd('gamemode survival Ali'); H.cmd('gamemode survival Veli');
  H.cmd('eco set Ali 100000');
  H.cmd('minecraft:give Ali minecraft:stone 2304');
  await H.sleep(900);
  H.check('Envanterde boş yuva yok', ali.inventory.emptySlotCount() === 0);
  if (rows().length) throw new Error('Temiz test sunucusu gerekli');

  // Şansı değiştirmeden ilk başarıya kadar dene. Her denemede yeni bir doğal blok kullan.
  let n = 0, chat;
  do {
    chat = await attempt(ali);
    n++;
    const line = rows()[n - 1] || '';
    if (!/\| ZOMBIE \| cost=5000\.00 .*\| (SUCCESS|FAIL_DESTROY)$/.test(line)) {
      throw new Error('Beklenmeyen işlem kaydı: ' + line);
    }
    if (line.endsWith(' | SUCCESS')) break;
    if (n === 16) throw new Error('Başarı gözlenemedi, teslim testi sonuçsuz');
  } while (true);
  H.check('Dolu envanter uyarısı verildi', /Envanteriniz dolu/.test(chat));
  H.check('Her denemede tek ücret alındı', await balance() === 100000 - 5000 * n);
  H.check('Başarıdan sonra doğal blok kaldırıldı', ali.blockAt(pos).name === 'air');
  H.check('Tek eşya yerde, envanterde kopya yok', drops(ali).length === 1 && count(ali) === 0);
  H.cmd('minecraft:tp Ali 4.5 -60 0.5');
  H.cmd('minecraft:tp Veli 0.5 -60 0.5');
  await H.sleep(1800);
  H.check('Diğer oyuncu yerdeki eşyayı alamadı', count(veli) === 0 && drops(veli).length === 1);
  H.cmd('minecraft:clear Ali minecraft:stone');
  H.cmd('minecraft:tp Ali 0.5 -60 0.5');
  await H.sleep(1400);
  H.check('Sahibi tek spawner aldı', count(ali) === 1 && count(veli) === 0 && drops(ali).length === 0);
  H.cmd('setblock 3 -61 0 minecraft:stone');
  await H.sleep(300);
  await ali.equip(ali.inventory.items().find(i => i.name === 'spawner'), 'hand');
  await ali.placeBlock(ali.blockAt(new H.Vec3(3, -61, 0)), new H.Vec3(0, 1, 0));
  await H.sleep(600);
  const owner = rows()[n - 1].split(' | ')[1];
  H.check('İşlemdeki oyuncu Ali', H.lines.some(line => line.includes('UUID of player Ali is ' + owner)));
  const placed = data => data && data.includes('sansspawner:player_placed') &&
    data.includes('sansspawner:owner') && data.includes(owner) && data.includes('minecraft:zombie');
  H.check('Yerleştirilen blokta tür ve sahip doğru', placed(await blockData()));
  const saved = rows();
  H.check('Tek başarı ve beklenen işlem sayısı', saved.length === n && saved.filter(s => s.endsWith(' | SUCCESS')).length === 1);
  ali.quit(); veli.quit(); await H.sleep(600);
  await H.stopServer();
  await H.startServer();
  ali = await join('Ali', 0.5);
  H.check('Yeniden başlatmada sahip ve tür korundu', placed(await blockData()));
  H.check('Doğal blok geri gelmedi', ali.blockAt(pos).name === 'air');
  H.check('Kopya eşya oluşmadı', count(ali) === 0 && drops(ali).length === 0);
  H.check('Bakiye korundu', await balance() === 100000 - 5000 * n);
  H.check('İşlem günlüğü korundu', JSON.stringify(saved) === JSON.stringify(rows()));
  const stats = await H.cmdWait('sansspawner stats Ali', /Ali › .*deneme/);
  H.check('Oyuncu deneme sayısı korundu', stats && stats.includes(`Ali › ${n} deneme`), stats);
  ali.quit(); await H.sleep(500);
  await H.stopServer();
  process.exit(H.summary() ? 1 : 0);
})().catch(async e => { console.error(e); await H.stopServer(); process.exit(2); });
