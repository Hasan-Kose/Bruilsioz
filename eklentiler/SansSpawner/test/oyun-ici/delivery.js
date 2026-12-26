// Boş, yerel Paper dünyasında varsayılan Zombi Spawnerı ile botlar ve gerçek yeniden başlatma.
const fs = require('fs');
const path = require('path');
const H = require('./harness');
// INVENTORY_CHANGE=fill veya free ile son yuvayı menü açıkken değiştir.
const change = process.env.INVENTORY_CHANGE || 'none';
if (!['none', 'fill', 'free'].includes(change)) throw new Error('Geçersiz INVENTORY_CHANGE');
// RESTART_DROP=1 ile kazanım duyurusu sürerken ödül yerdeyken yeniden başlat.
const restartDrop = process.env.RESTART_DROP === '1';
const testHoppers = process.env.HOPPER_TEST === '1';
const testOwnersOnly = process.env.OWNER_TEST === '1';
if (restartDrop && (testOwnersOnly || change === 'free')) throw new Error('Yeniden başlatma için yerde ödül gerekli');
if (testOwnersOnly && (testHoppers || change !== 'none')) throw new Error('Sahiplik testi tek başına çalıştırılmalı');
if (testHoppers && change === 'free') throw new Error('Huni testi için envanter dolu olmalı');
const pos = new H.Vec3(0, -60, 2);
const audit = path.join(process.env.SRV, 'plugins/SansSpawner/logs/spawner-transactions.log');
const rows = () => fs.existsSync(audit) ? fs.readFileSync(audit, 'utf8').trim().split(/\r?\n/).filter(Boolean) : [];
const count = b => b.inventory.items().filter(i => i.name === 'spawner').reduce((n, i) => n + i.count, 0);
const drops = b => Object.values(b.entities).filter(e => e.name === 'item' && e.position.distanceTo(b.entity.position) < 5);
const blockData = () => H.cmdWait('data get block 3 -60 0', /has the following block data/);

async function balance(name = 'Ali') {
  const line = await H.cmdWait('balance ' + name, new RegExp('Balance of ' + name + ': [$]'));
  if (!line) throw new Error('Bakiye okunamadı');
  return Number(line.split('$').pop().replace(/,/g, ''));
}

async function join(name, x) {
  const bot = await H.joinBot(name);
  H.cmd(`minecraft:tp ${name} ${x} -60 0.5 0 0`);
  await H.sleep(1100);
  return bot;
}

async function setLastSlot(bot, view, full) {
  const slot = view.hotbarStart + 8;
  const item = full ? 'minecraft:stone 64' : 'minecraft:air';
  H.cmd('minecraft:item replace entity ' + bot.username + ' hotbar.8 with ' + item);
  const end = Date.now() + 5000;
  while (Date.now() < end) {
    const stack = view.slots[slot];
    if (view.emptySlotCount() === (full ? 0 : 1) &&
        (full ? stack?.name === 'stone' && stack.count === 64 : !stack)) return;
    await H.sleep(50);
  }
  throw new Error('Son envanter yuvası güncellenmedi');
}

// HOPPER_TEST=1: RESTART_DROP ile sahibi dönmeden, aksi halde sahibi oyundayken.
async function checkMovingCart(observer, drop) {
  const point = new H.Vec3(0.5, -60, -2.5);
  const coords = point.toArray().join(' ');
  const key = fs.readFileSync(path.join(path.dirname(audit), 'spawner-identities.log'), 'utf8').split(' | ')[1];
  const sameReward = entity => {
    const stack = entity.getDroppedItem();
    return entity.uuid === drop.uuid && entity.position.distanceTo(point) < 0.7 &&
      stack?.name === 'spawner' && stack.count === 1 && key && H.text(stack.customLore).includes(key);
  };
  H.cmd('minecraft:fill -7 -61 -3 4 -61 -3 minecraft:redstone_block');
  H.cmd('minecraft:fill -7 -60 -3 4 -60 -3 minecraft:powered_rail[shape=east_west]');
  H.cmd('minecraft:tp ' + drop.uuid + ' ' + coords);
  H.cmd('minecraft:summon minecraft:item ' + coords + ' {Motion:[0d,0d,0d],Item:{id:"minecraft:stone",count:1}}');
  await H.sleep(600);
  const before = drops(observer);
  if (!before.some(sameReward) || !before.some(e => e.position.distanceTo(point) < 0.7 &&
      e.getDroppedItem()?.name === 'stone')) throw new Error('Rayda ödül ve kontrol taşı bekleniyordu');

  H.cmd('minecraft:summon minecraft:hopper_minecart -5.5 -60 -2.5 {Tags:["hareketli"],Motion:[0.3d,0d,0d]}');
  await H.sleep(1800);
  // Yalnızca ödülü geçip rayın öbür tarafına ulaşan vagonun içeriğini oku.
  const cart = '@e[type=minecraft:hopper_minecart,tag=hareketli,x=2,y=-61,z=-4,dx=18,dy=3,dz=3,limit=1]';
  const contents = await H.cmdWait('minecraft:data get entity ' + cart + ' Items', /has the following entity data/);
  if (!contents?.includes('minecraft:stone')) throw new Error('Vagon rayı geçip kontrol taşını almadı');
  const after = drops(observer);
  H.check('Hareketli vagon yalnızca taşı aldı, aynı kimlikli tek ödül yerde',
    !contents.includes('minecraft:spawner') && after.length === 1 && sameReward(after[0]));
}

// Taşı da aynı noktaya bırak. Taş alınmadıysa toplama işlemini sınamış olmayız.
async function checkHoppers(ali, drop) {
  for (const cart of [false, true]) {
    const label = cart ? 'Hunili vagon' : 'Huni';
    const point = cart ? new H.Vec3(-1.5, -59.5, 3.5) : new H.Vec3(2.5, -60, 3.5);
    const coords = point.toArray().join(' ');
    if (cart) H.cmd('minecraft:summon minecraft:hopper_minecart -1.5 -60 3.5');
    else H.cmd('minecraft:setblock 2 -61 3 minecraft:hopper');
    H.cmd('minecraft:tp ' + drop.uuid + ' ' + coords);
    H.cmd('minecraft:summon minecraft:item ' + coords + ' {Item:{id:"minecraft:stone",count:1}}');
    await H.sleep(1800);
    const target = cart ? 'entity @e[type=minecraft:hopper_minecart,tag=!hareketli,limit=1]' : 'block 2 -61 3';
    const contents = await H.cmdWait('minecraft:data get ' + target + ' Items', /has the following (block|entity) data/);
    if (!contents?.includes('minecraft:stone')) throw new Error(label + ' kontrol taşını almadı');
    const reward = drops(ali).find(e => e.uuid === drop.uuid);
    const stack = reward?.getDroppedItem();
    const protectedDrop = !contents.includes('minecraft:spawner') && reward &&
      reward.position.distanceTo(point) < 1 && stack?.name === 'spawner' && stack.count === 1;
    H.check(label + ' taşı aldı, sahipli spawner yerde kaldı', protectedDrop);
    if (!protectedDrop) throw new Error(label + ' üzerinde tek ödül bekleniyordu');
  }
}

async function restartWithDrop(ali, veli, drop, n) {
  const identityLog = path.join(path.dirname(audit), 'spawner-identities.log');
  const history = fs.readFileSync(identityLog, 'utf8');
  const transactions = fs.readFileSync(audit, 'utf8');
  const key = history.split(' | ')[1];
  const sameReward = entity => {
    const item = entity?.getDroppedItem();
    return entity?.uuid === drop.uuid && item?.name === 'spawner' && item.count === 1 &&
      H.text(item.customLore).includes(key);
  };
  if (!key || !sameReward(drop)) throw new Error('Yerdeki ödül kimlik kaydıyla eşleşmiyor');
  // RESTART_DROP=1 HOPPER_TEST=1: aynı huni ve üzerindeki iki eşya dünyayla kaydedilmeli.
  const point = new H.Vec3(-2.5, -60, 0.5);
  const onHopper = bot => drops(bot).filter(e => e.position.distanceTo(point) < 1);
  const lockedPair = bot => {
    const items = onHopper(bot);
    return items.length === 2 && items.some(sameReward) &&
      items.some(e => e.getDroppedItem()?.name === 'stone');
  };
  if (testHoppers) {
    H.cmd('minecraft:setblock -4 -61 0 minecraft:redstone_block');
    H.cmd('minecraft:setblock -3 -61 0 minecraft:hopper');
    H.cmd('minecraft:tp ' + drop.uuid + ' -2.5 -60 0.5');
    H.cmd('minecraft:summon minecraft:item -2.5 -60 0.5 {Motion:[0d,0d,0d],Item:{id:"minecraft:stone",count:1}}');
    await H.sleep(900);
    if (!lockedPair(ali)) throw new Error('Kilitli hunide ödül ve kontrol taşı bekleniyordu');
  }
  const active = bot => bot.bossBars.some(bar => H.text(bar.title).includes('Ali › Zombi Spawnerı') &&
    bar.health > 0 && bar.health < 1);
  if (!active(ali) || !active(veli)) throw new Error('İki oyuncuda da etkin kazanım duyurusu bekleniyordu');
  await H.stopServer();
  await H.startServer();

  veli = await join('Veli', 0.5);
  if (testHoppers) {
    if (!lockedPair(veli)) throw new Error('Yeniden başlatmada kilitli hunideki eşyalar korunmadı');
    H.cmd('minecraft:setblock -4 -61 0 minecraft:air');
    await H.sleep(1800);
    const contents = await H.cmdWait('minecraft:data get block -3 -61 0 Items', /has the following block data/);
    const left = onHopper(veli);
    H.check('Sahibi çevrim dışıyken kilidi açılan huni yalnızca kontrol taşını aldı',
      contents?.includes('minecraft:stone') && !contents.includes('minecraft:spawner') &&
      left.length === 1 && sameReward(left[0]));
    await checkMovingCart(veli, drop);
    // Oyuncunun kontrol taşını huni çekmesin.
    H.cmd('minecraft:tp ' + drop.uuid + ' 0.5 -60 0.5');
  }
  // Taş, diğer oyuncunun eşya toplayabildiğini doğrular.
  H.cmd('minecraft:tp Veli ' + drop.uuid);
  H.cmd('minecraft:execute at Veli run summon minecraft:item ~ ~ ~ {Item:{id:"minecraft:stone",count:1}}');
  await H.sleep(1800);
  const ground = drops(veli);
  H.check('Sahibi yokken Veli yalnızca kontrol taşını aldı', count(veli) === 0 &&
    veli.inventory.items().some(i => i.name === 'stone' && i.count === 1) &&
    ground.length === 1 && sameReward(ground[0]) && ground[0].position.distanceTo(veli.entity.position) < 0.8);
  ali = await join('Ali', 0.5);
  H.check('Duyuru yeniden başlamadı', !ali.bossBars.length && !veli.bossBars.length);
  H.check('Dolu envanterde kopya yok, tek ödül yerde', ali.inventory.emptySlotCount() === 0 &&
    count(ali) === 0 && drops(ali).length === 1 && sameReward(drops(ali)[0]));
  H.check('Ödül yerdeyken ücret ve günlükler korundu', await balance() === 100000 - 5000 * n &&
    fs.readFileSync(audit, 'utf8') === transactions && fs.readFileSync(identityLog, 'utf8') === history);
  return { ali, veli };
}

async function attempt(bot) {
  if (change !== 'none') await setLastSlot(bot, bot.inventory, change === 'free');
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
  if (change !== 'none') {
    const fill = change === 'fill';
    H.check('Menü açılışında boş yuva sayısı', w.emptySlotCount() === (fill ? 1 : 0), w.emptySlotCount());
    const n = rows().length;
    await setLastSlot(bot, w, fill);
    H.check('Aynı menüde boş yuva sayısı değişti', bot.currentWindow === w &&
      w.emptySlotCount() === (fill ? 0 : 1), w.emptySlotCount());
    H.check('Onay öncesi işlem ve ücret yok', rows().length === n && await balance() === 100000 - 5000 * n);
  }
  const from = bot.chatLog.length;
  await bot.clickWindow(31, 0, 0);
  await H.sleep(900);
  return bot.chatLog.slice(from).join(' ');
}

async function testOwners(ali, veli) {
  const rewards = [];
  for (const bot of [ali, veli]) {
    const name = bot.username;
    H.cmd('eco set ' + name + ' 100000');
    H.cmd('minecraft:give ' + name + ' minecraft:stone 2304');
    H.cmd('minecraft:tp ' + name + ' 0.5 -60 0.5');
    await H.sleep(900);
    H.check(name + ' envanteri dolu', bot.inventory.emptySlotCount() === 0);
    const start = rows().length;
    for (let n = 1; n <= 16; n++) {
      const chat = await attempt(bot);
      const line = rows()[start + n - 1] || '';
      if (rows().length !== start + n || !/\| ZOMBIE \| cost=5000\.00 .*\| (SUCCESS|FAIL_DESTROY)$/.test(line)) {
        throw new Error('Beklenmeyen işlem kaydı: ' + line);
      }
      const owner = line.split(' | ')[1];
      if (!H.lines.some(s => s.includes('UUID of player ' + name + ' is ' + owner))) throw new Error('İşlem sahibi yanlış');
      if (!line.endsWith(' | SUCCESS')) continue;
      const fresh = drops(bot).filter(e => !rewards.some(r => r.uuid === e.uuid));
      const item = fresh[0]?.getDroppedItem();
      if (fresh.length !== 1 || !fresh[0].uuid || item?.name !== 'spawner' || item.count !== 1) {
        throw new Error(name + ' için yeni ve tek ödül bekleniyordu');
      }
      H.check(name + ' dolu envanter uyarısı ve teslim', /Envanteriniz dolu/.test(chat) && count(bot) === 0);
      H.check(name + ' bakiyesi', await balance(name) === 100000 - 5000 * n);
      rewards.push({ name, uuid: fresh[0].uuid, n });
      H.cmd('minecraft:tp ' + fresh[0].uuid + ' 3.5 -60 0.5');
      H.cmd('minecraft:tp ' + name + ' 5.5 -60 0.5');
      await H.sleep(500);
      break;
    }
    if (!rewards.some(r => r.name === name)) throw new Error('Başarı gözlenemedi, test sonuçsuz');
  }
  const saved = rows();
  const point = new H.Vec3(3.5, -60, 0.5);
  const intact = (bot, reward) => drops(bot).some(e => e.uuid === reward.uuid &&
    e.position.distanceTo(point) < 0.5 && e.getDroppedItem()?.name === 'spawner' && e.getDroppedItem().count === 1);
  // Aynı noktadaki iki taş birleşmiyorsa ödüllerin ayrı kalması tek başına yeterli kanıt değildir.
  for (let i = 0; i < 2; i++) H.cmd('minecraft:summon minecraft:item 3.5 -60 0.5 {Motion:[0d,0d,0d],Item:{id:"minecraft:stone",count:1}}');
  await H.sleep(3500);
  const stones = drops(ali).filter(e => e.getDroppedItem()?.name === 'stone');
  if (stones.length !== 1 || stones[0].getDroppedItem().count !== 2) throw new Error('Kontrol taşları birleşmedi');
  H.check('Kontrol taşları birleşti, iki ödül ayrı kaldı', drops(ali).length === 3 && rewards.every(r => intact(ali, r)));
  ali.quit(); veli.quit(); await H.sleep(600);
  await H.stopServer();
  await H.startServer();
  ali = await join('Ali', 5.5);
  veli = await join('Veli', 6.5);
  H.check('Yeniden başlatmada iki ayrı ödül yerde', drops(ali).length === 3 && rewards.every(r => intact(ali, r)));
  // İlk gelen bot iki ödülün de sahibi değildir. Taşları gerçekten alabilmelidir.
  const visitor = await join('Can', 7.5);
  H.cmd('deop Can');
  H.cmd('gamemode survival Can');
  H.cmd('minecraft:tp Can 3.5 -60 0.5');
  await H.sleep(1800);
  H.check('Can kontrol taşlarını aldı', visitor.inventory.items().some(i => i.name === 'stone' && i.count === 2));
  H.check('Can iki ödülü de alamadı', count(visitor) === 0 && drops(visitor).length === 2 &&
    rewards.every(r => intact(visitor, r)));
  visitor.quit();
  await H.sleep(500);
  H.check('Yeniden başlatmada envanterde kopya yok', count(ali) === 0 && count(veli) === 0);
  H.check('Doğal blok geri gelmedi', ali.blockAt(pos).name === 'air');
  for (const r of rewards) H.check(r.name + ' bakiyesi korundu', await balance(r.name) === 100000 - 5000 * r.n);
  for (const bot of [ali, veli]) {
    H.cmd('minecraft:clear ' + bot.username + ' minecraft:stone');
    H.cmd('minecraft:tp ' + bot.username + ' 3.5 -60 0.5');
    await H.sleep(1600);
    H.check(bot.username + ' yalnızca kendi ödülünü aldı', count(bot) === 1 &&
      (bot === ali ? drops(bot).length === 1 && intact(bot, rewards[1]) && count(veli) === 0 :
        drops(bot).length === 0 && count(ali) === 1));
    H.cmd('minecraft:tp ' + bot.username + ' 5.5 -60 0.5');
  }
  H.check('İki başarı ve değişmeyen işlem günlüğü', saved.filter(s => s.endsWith(' | SUCCESS')).length === 2 &&
    JSON.stringify(saved) === JSON.stringify(rows()));
  ali.quit(); veli.quit(); await H.sleep(600);
  await H.stopServer();
  process.exit(H.summary() ? 1 : 0);
}

(async () => {
  const srv = process.env.SRV;
  const props = fs.readFileSync(path.join(srv, 'server.properties'), 'utf8');
  if (!/^server-ip=127\.0\.0\.1$/m.test(props) || !/^level-name=world$/m.test(props) ||
      fs.existsSync(path.join(srv, 'world')) || fs.existsSync(audit)) throw new Error('Temiz yerel sunucu gerekli');
  await H.startServer();
  let ali = await join('Ali', 0.5);
  let veli = await join('Veli', 5.5);
  H.cmd('deop Ali'); H.cmd('deop Veli');
  H.cmd('gamemode survival Ali'); H.cmd('gamemode survival Veli');
  if (testOwnersOnly) return testOwners(ali, veli);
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
  H.check('Dolu envanter uyarısı teslim şekliyle uyumlu', /Envanteriniz dolu/.test(chat) === (change !== 'free'));
  H.check('Her denemede tek ücret alındı', await balance() === 100000 - 5000 * n);
  H.check('Başarıdan sonra doğal blok kaldırıldı', ali.blockAt(pos).name === 'air');
  if (change === 'free') {
    H.check('Açılan yuvaya tek spawner yerleşti', ali.inventory.slots[ali.inventory.hotbarStart + 8]?.name === 'spawner' &&
      count(ali) === 1 && count(veli) === 0 && drops(ali).length === 0);
    H.cmd('minecraft:clear Ali minecraft:stone');
    await H.sleep(500);
  } else {
    // Eşya rastgele bir yöne düşebilir. İki bot da aynı eşyanın yanına gitmeli.
    const ground = drops(ali);
    const drop = ground[0];
    const stack = drop?.getDroppedItem();
    if (ground.length !== 1 || !drop.uuid || stack?.name !== 'spawner' || stack.count !== 1) {
      throw new Error('Yerde tek bir spawner bekleniyordu');
    }
    H.check('Tek eşya yerde, envanterde kopya yok', count(ali) === 0);
    if (restartDrop) ({ ali, veli } = await restartWithDrop(ali, veli, drop, n));
    if (testHoppers && !restartDrop) await checkMovingCart(ali, drop);
    if (testHoppers) await checkHoppers(ali, drop);
    H.cmd('minecraft:tp Ali 5.5 -60 0.5');
    H.cmd('minecraft:tp Veli ' + drop.uuid);
    await H.sleep(1800);
    const nearby = drops(veli).find(e => e.uuid === drop.uuid);
    H.check('Diğer oyuncu eşyanın üstünde dururken alamadı', count(veli) === 0 &&
      nearby && nearby.position.distanceTo(veli.entity.position) < 0.8);
    H.cmd('minecraft:tp Veli 5.5 -60 0.5');
    H.cmd('minecraft:clear Ali minecraft:stone');
    H.cmd('minecraft:tp Ali ' + drop.uuid);
    const end = Date.now() + 5000;
    while (Date.now() < end && (!count(ali) || drops(ali).length)) await H.sleep(100);
    H.check('Sahibi tek spawner aldı', count(ali) === 1 && count(veli) === 0 && drops(ali).length === 0);
    H.cmd('minecraft:tp Ali 0.5 -60 0.5');
  }
  H.cmd('setblock 3 -61 0 minecraft:stone');
  await H.sleep(300);
  const reward = ali.inventory.items().find(i => i.name === 'spawner');
  const identity = H.text(reward.customLore).match(/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/)?.[0];
  const movements = fs.readFileSync(path.join(path.dirname(audit), 'spawner-identities.log'), 'utf8').trim().split(/\r?\n/);
  H.check('Yalnızca kazanan ödülün kimliği kaydedildi', identity && movements.length === 1 &&
    movements[0].includes(' | ' + identity + ' | WIN | '));
  await ali.equip(reward, 'hand');
  await ali.placeBlock(ali.blockAt(new H.Vec3(3, -61, 0)), new H.Vec3(0, 1, 0));
  await H.sleep(600);
  const owner = rows()[n - 1].split(' | ')[1];
  H.check('İşlemdeki oyuncu Ali', H.lines.some(line => line.includes('UUID of player Ali is ' + owner)));
  const placed = data => data && data.includes('sansspawner:player_placed') &&
    data.includes('sansspawner:spawner_id') && data.includes(identity) &&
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
