// Yalnızca geçici, boş bir yerel Paper dünyası. İki kazanım ve yeniden başlatma.
const fs = require('fs');
const path = require('path');
const H = require('./harness');
const srv = process.env.SRV;
const dir = path.join(srv, 'plugins/SansSpawner');
const noAudit = process.env.NO_AUDIT === '1';
const disconnect = process.env.TRANSFER_DISCONNECT === '1';
const eeMode = process.env.EE_TOOL || '0';
if (!['0', '1', 'stress'].includes(eeMode)) throw new Error('Geçersiz EE_TOOL');
const enchanted = eeMode !== '0';
// Normal seviye I. Yalnızca sınır testinde komutla seviye IV verilir.
const silkLevel = eeMode === 'stress' ? 4 : 1;
const region = process.env.WG_TRANSFER === '1';
const full = process.env.FULL_TRANSFER || 'off';
if (!['off', 'player', 'hopper'].includes(full)) throw new Error('Geçersiz FULL_TRANSFER');
const restartDrop = process.env.RESTART_DROP === '1';
if (restartDrop && full === 'off') throw new Error('RESTART_DROP için FULL_TRANSFER gerekli');
const transferTest = full !== 'off' || region || enchanted || disconnect || process.env.TRANSFER_TEST === '1';
if (transferTest && noAudit) throw new Error('Devir testi için günlük açık olmalı');
const rows = name => {
  const file = path.join(dir, 'logs', 'spawner-' + name + '.log');
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8').trim().split(/\r?\n/).filter(Boolean) : [];
};
const history = () => rows('identities');
const target = new H.Vec3(3, -60, 0);
const source = new H.Vec3(0, -60, 2);
const uuid = /[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/;
const rewards = bot => bot.inventory.items().filter(it => it.name === 'spawner');
const id = it => H.text(it.customLore).match(uuid)?.[0];

function check(label, ok) {
  H.check(label, ok);
  if (!ok) throw new Error(label);
}
async function until(test, label) {
  const end = Date.now() + 10000;
  while (!test()) {
    if (Date.now() > end) throw new Error(label);
    await H.sleep(100);
  }
}
async function login() {
  await H.startServer();
  const bot = await H.joinBot('Ali');
  H.cmd('gamemode survival Ali');
  H.cmd('minecraft:tp Ali 0.5 -60 0.5 0 0');
  await H.sleep(1000);
  return bot;
}
async function win(bot, n) {
  const previous = rewards(bot).map(id);
  H.cmd('minecraft:setblock 0 -60 2 minecraft:spawner{SpawnData:{entity:{id:"minecraft:zombie"}}}');
  await until(() => bot.blockAt(source)?.name === 'spawner', 'Doğal blok yok');
  bot.setQuickBarSlot(8);
  bot.setControlState('sneak', true);
  await H.sleep(300);
  await bot.lookAt(source.offset(0.5, 0.5, 0.5), true);
  await bot.activateBlock(bot.blockAt(source));
  await until(() => bot.currentWindow?.inventoryStart === 45, 'Menü açılmadı');
  bot.setControlState('sneak', false);
  await bot.clickWindow(31, 0, 0);
  await until(() => rewards(bot).length === n && (noAudit || history().length === n) &&
    bot.blockAt(source)?.name === 'air', 'Ödül veya kayıt eksik');
  if (noAudit) {
    const item = rewards(bot).find(it => !previous.includes(id(it)));
    check(n + '. ödülün günlükten bağımsız kimliği', item?.count === 1 && uuid.test(id(item)));
    return id(item);
  }
  const current = history()[n - 1].split(' | ');
  const item = rewards(bot).find(it => id(it) === current[1]);
  check(n + '. ödülün eşya kimliği, türü ve kaydı', uuid.test(current[1]) &&
    current[2] === 'WIN_BYPASS' && item?.count === 1 && current.at(-1) === 'ZOMBIE');
  return current[1];
}
function playerId(name) {
  const prefix = 'UUID of player ' + name + ' is ';
  const value = H.lines.find(line => line.includes(prefix))?.split(prefix)[1]?.trim();
  if (!value) throw new Error(name + ' UUID bulunamadı');
  return value;
}
async function blockIdentity(expected, owner = 'Ali') {
  const data = await H.cmdWait('data get block 3 -60 0', /following block data|not a block entity/);
  // UUID açıklamada da görünebilir. Kalıcı anahtarların değerlerini denetle.
  check('Blok kimliği, tür ve sahiplik (' + owner + ')',
    data?.match(/"sansspawner:spawner_id":\s*"([^"]+)"/)?.[1] === expected &&
    data.match(/"sansspawner:owner":\s*"([^"]+)"/)?.[1] === playerId(owner) &&
    data.includes('minecraft:zombie'));
}
async function place(bot, key, remaining = 1) {
  const item = rewards(bot).find(it => id(it) === key);
  await bot.equip(item, 'hand');
  await bot.placeBlock(bot.blockAt(target.offset(0, -1, 0)), new H.Vec3(0, 1, 0));
  await until(() => rewards(bot).length === remaining && bot.blockAt(target)?.name === 'spawner', 'Yerleştirilemedi');
  await blockIdentity(key, bot.username);
}
async function confirmLogout(bot, from) {
  check(bot.username + ' bağlantısının koptuğunu sunucu doğruladı',
    await H.waitLine(new RegExp(bot.username + ' left the game'), 5000, from));
}
async function equipPick(bot) {
  const enchants = enchanted
    ? JSON.stringify({'excellentenchants:silk_spawner': silkLevel, 'minecraft:silk_touch': 1, 'minecraft:efficiency': 4})
    : '{"minecraft:silk_touch":1}';
  H.cmd('minecraft:give ' + bot.username + ' minecraft:diamond_pickaxe[enchantments=' + enchants + ']');
  const pick = () => bot.inventory.items().find(it => it.name === 'diamond_pickaxe');
  await until(pick, bot.username + ' kazması yok');
  await bot.equip(pick(), 'hand');
  if (enchanted) await verifyPick(bot);
}
async function verifyPick(bot) {
  const held = await H.cmdWait('data get entity ' + bot.username + ' SelectedItem', /following entity data/);
  check(bot.username + ' üç büyülü kazmayı tutuyor', held &&
    held.includes('minecraft:diamond_pickaxe') &&
    held.match(/"excellentenchants:silk_spawner":\s*(\d+)/)?.[1] === String(silkLevel) &&
    /"minecraft:silk_touch":\s*1\b/.test(held) && /"minecraft:efficiency":\s*4\b/.test(held));
}
async function membership(name, add) {
  const action = add ? 'addmember' : 'removemember';
  const result = add ? /updated with new members/ : /updated with members removed/;
  check(name + (add ? ' bölgeye eklendi' : ' bölgeden çıkarıldı'),
    await H.cmdWait('rg ' + action + ' -w world devir ' + name, result, 15000));
}
async function setBreak(flag) {
  const line = await H.cmdWait('rg flag -w world devir block-break ' + flag, /Region flag block-break set/, 15000);
  check('Bölgede kırma kuralı ' + flag, line?.includes(flag.toUpperCase()));
}
async function transfer(ali, key, kept) {
  const drops = bot => Object.values(bot.entities).filter(e => e.name === 'item' && e.position.distanceTo(target) < 10);
  const one = (bot, expected) => rewards(bot).length === 1 && rewards(bot)[0].count === 1 && id(rewards(bot)[0]) === expected;
  let veli = await H.joinBot('Veli');
  H.cmd('minecraft:gamemode survival Veli');
  H.cmd('minecraft:tp Veli 0.5 -60 -4.5');
  await H.sleep(800);
  await ali.lookAt(new H.Vec3(0.5, -60, 2.5), true);
  await ali.tossStack(rewards(ali).find(it => id(it) === key));
  await until(() => drops(ali).length === 1, 'Devredilecek eşya yerde yok');
  H.cmd('minecraft:tp Ali -4.5 -60 0.5');
  // Fırlatılan eşya hareket ederken ilk konumunda beklemek yerine yere inmesini bekle.
  const drop = drops(ali)[0];
  await H.sleep(1500);
  if (disconnect) {
    const from = H.lines.length;
    ali._client.socket.destroy();
    await confirmLogout(ali, from);
    const ground = drops(veli);
    const stack = ground[0]?.getDroppedItem();
    check('Gönderen yokken yerde yalnızca devredilen spawner var',
      ground.length === 1 && ground[0].uuid === drop.uuid && stack?.name === 'spawner' &&
      stack.count === 1 && id(stack) === key && !rewards(veli).length);
    ali = await H.joinBot('Ali');
    await until(() => one(ali, kept), 'Gönderenin diğer eşyası korunmadı');
    check('Gönderen yeniden girince eşya yerde kaldı', drops(veli).length === 1 &&
      drops(veli)[0].uuid === drop.uuid && history().length === 4);

    // Envanter güncellemesini beklemeden, tam bu eşyanın alınma paketinde kes.
    let collected = false;
    const onCollect = (player, item) => {
      if (player.id !== veli.entity.id || item.uuid !== drop.uuid) return;
      collected = true;
      veli._client.socket.destroy();
    };
    const start = H.lines.length;
    veli.on('playerCollect', onCollect);
    H.cmd('minecraft:tp Veli ' + drop.uuid);
    await until(() => collected, 'Veli için teslim paketi gelmedi');
    veli.removeListener('playerCollect', onCollect);
    await confirmLogout(veli, start);
    await until(() => !drops(ali).length, 'Alıcı çıkınca yerde eşya kaldı');
    check('Alıcı çevrimdışıyken gönderene kopya dönmedi', one(ali, kept) && history().length === 4);
    veli = await H.joinBot('Veli');
  } else {
    H.cmd('minecraft:tp Veli ' + drop.uuid);
  }
  await until(() => one(veli, key) && !drops(veli).length, 'Veli aynı kimlikli spawnerı almadı');
  check('Devirde Ali ikinci eşyayı korudu, yerde kopya yok', one(ali, kept) && !drops(veli).length);
  H.cmd('minecraft:tp Veli 0.5 -60 0.5');
  await H.sleep(700);
  if (region) await membership('Veli', true);
  await place(veli, key, 0);
  ali.quit();
  veli.quit();
  await H.sleep(500);
  await H.stopServer();

  ali = await login();
  veli = await H.joinBot('Veli');
  H.cmd('minecraft:tp Veli 3.5 -60 -2.5');
  await H.sleep(800);
  await blockIdentity(key, 'Veli');
  const from = ali.chatLog.length;
  // Komuttan önce bakış yönünü sunucuda hedef bloğa sabitle.
  await H.cmdWait('minecraft:tp Ali 0.5 -60 0.5 -90 20', /Teleported Ali/);
  await H.sleep(300);
  ali.chat('/sansspawner info');
  check('Eski sahip bilgi komutunda Veli ve aynı kimliği görüyor',
    await H.waitChat(ali, /Veli yerleştirdi/, 5000, from) && await H.waitChat(ali, new RegExp(key), 5000, from));

  await ali.equip(ali.inventory.items().find(it => it.name === 'diamond_pickaxe'), 'hand');
  if (enchanted) await verifyPick(ali);
  const start = ali.chatLog.length;
  const attempt = ali.dig(ali.blockAt(target)).catch(() => {});
  check('Eski sahibin geri alma isteği reddedildi', await H.waitChat(ali, /Bu spawner size ait değil/, 6000, start));
  await attempt;
  await H.sleep(500);
  await blockIdentity(key, 'Veli');
  check('Reddedilen kırmada eşya veya hareket oluşmadı',
    one(ali, kept) && !rewards(veli).length && !drops(veli).length && history().length === 5);

  H.cmd('minecraft:tp Ali -4.5 -60 0.5');
  await equipPick(veli);
  if (full !== 'off') {
    const spaces = veli.inventory.emptySlotCount();
    check('Kazma dışında yuvalar boş', spaces === 35);
    H.cmd('minecraft:give Veli minecraft:stone ' + spaces * 64);
    // /give sırasında istemcide kısa süre görünen taşlar da kaybolmuş olmalı.
    await until(() => veli.inventory.emptySlotCount() === 0 && !drops(veli).length,
      'Envanter dolmadı veya yerde eşya kaldı');
    const stacks = veli.inventory.items().filter(i => i.name === 'stone' && i.count === 64);
    check('Veli kırmadan önce envanteri dolu', stacks.length === spaces && !rewards(veli).length);
  }
  if (region) {
    // Sahiplik tek başına WorldGuard korumasını aşmamalı.
    const denied = async reason => {
      const mark = veli.chatLog.length;
      const attempt = veli.dig(veli.blockAt(target)).catch(() => {});
      check(reason + ' WorldGuard kırmayı reddetti',
        await H.waitChat(veli, /can't break/i, 6000, mark));
      await attempt;
      await H.sleep(500);
      await blockIdentity(key, 'Veli');
      check(reason + ' eşya ve işlem sayısı değişmedi',
        one(ali, kept) && !rewards(veli).length && !drops(veli).length &&
        history().length === 5 && rows('transactions').length === 2);
    };
    await membership('Veli', false);
    await denied('Üyelik kaldırılınca');
    await membership('Veli', true);
    await setBreak('deny');
    await denied('Üyenin kırma izni kapatılınca');
    await setBreak('allow');
  }
  await veli.dig(veli.blockAt(target));
  await H.sleep(600);
  if (full !== 'off') {
    await until(() => drops(veli).some(e => e.getDroppedItem()?.name === 'spawner'), 'Spawner yere düşmedi');
    let [item] = drops(veli);
    const single = () => {
      const nearby = drops(veli);
      const stack = nearby[0]?.getDroppedItem();
      return nearby.length === 1 && nearby[0].uuid === item.uuid &&
        stack?.name === 'spawner' && stack.count === 1 && id(stack) === key;
    };
    H.cmd('minecraft:tp Veli ' + item.uuid);
    await H.sleep(1200);
    check('Dolu envanterde aynı kimlikle tek spawner yerde',
      veli.inventory.emptySlotCount() === 0 && !rewards(veli).length && single());
    if (restartDrop) {
      const entityId = item.uuid;
      const before = history().join('\n');
      const mark = H.lines.length;
      veli._client.socket.destroy();
      await confirmLogout(veli, mark);
      check('Sahibi çevrimdışıyken tek spawner yerde',
        drops(ali).length === 1 && drops(ali)[0].uuid === entityId && one(ali, kept));
      ali.quit();
      await H.sleep(500);
      await H.stopServer();
      ali = await login();
      await until(() => drops(ali).some(e => e.uuid === entityId), 'Kayıttaki eşya yüklenmedi');
      check('Yeni sahip girmeden aynı eşya yerde', one(ali, kept) && drops(ali).length === 1 &&
        id(drops(ali)[0].getDroppedItem()) === key);
      veli = await H.joinBot('Veli');
      await until(() => veli.inventory.emptySlotCount() === 0 &&
        drops(veli).some(e => e.uuid === entityId && e.getDroppedItem()), 'Envanter veya eşya yüklenmedi');
      item = drops(veli).find(e => e.uuid === entityId);
      check('Yeniden başlatmada kimlik, dolu envanter ve işlem geçmişi korundu',
        single() && !rewards(veli).length && veli.blockAt(target)?.name === 'air' &&
        history().join('\n') === before && rows('transactions').length === 2);
    }
    // Aynı noktadaki kontrol taşı, eşya toplamanın gerçekten çalıştığını gösterir.
    const point = target.offset(0.5, 0, 0.5);
    const coords = point.toArray().join(' ');
    if (full === 'hopper') H.cmd('minecraft:setblock 3 -61 0 minecraft:hopper');
    else H.cmd('minecraft:tp Ali ' + coords);
    H.cmd('minecraft:tp ' + item.uuid + ' ' + coords);
    H.cmd('minecraft:summon minecraft:item ' + coords + ' {Motion:[0d,0d,0d],Item:{id:"minecraft:stone",count:1}}');
    await H.sleep(1800);
    if (full === 'hopper') {
      const contents = await H.cmdWait('minecraft:data get block 3 -61 0 Items', /following block data/);
      check('Huni kontrol taşını aldı', contents?.includes('minecraft:stone'));
      check('Huni spawnerı alamadı', !contents.includes('minecraft:spawner') && single() &&
        item.position.distanceTo(point) < 1);
    } else {
      check('Eski sahip kontrol taşını aldı', ali.inventory.items().some(i => i.name === 'stone'));
      check('Eski sahip yerdeki spawnerı alamadı', one(ali, kept) && single() &&
        item.position.distanceTo(ali.entity.position) < 1);
    }
    H.cmd('minecraft:clear Veli minecraft:stone 64');
    H.cmd('minecraft:tp Veli ' + item.uuid);
  } else {
    H.cmd('minecraft:tp Veli 3.5 -60 0.5');
  }
  await until(() => one(veli, key), 'Yeni sahip spawnerı geri alamadı');
  check('Veli tek eşya aldı, blok ve yerde kopya yok',
    one(ali, kept) && veli.blockAt(target).name === 'air' && !drops(veli).length);
  ali.quit();
  veli.quit();
  await H.sleep(500);
  await H.stopServer();
  const moves = history().map(row => row.split(' | ')).filter(row => row[1] === key);
  // Seviye I'de EE tetiklenmezse İpeksi Dokunuş tek başına geri alır.
  const allowedDrops = eeMode === 'stress' ? ['DROP_EE'] : enchanted ? ['DROP_EE', 'DROP_SILK'] : ['DROP_SILK'];
  const dropsLogged = moves.filter(row => allowedDrops.includes(row[2]));
  check('Her kırma için tek geçerli eşya kaydı (' + dropsLogged.map(row => row[2]).join(', ') + ')',
    dropsLogged.length === 2);
  check('Aynı kimlikte tüm işlemler doğru oyuncuya yazıldı',
    history().length === 6 && moves.map(row => row[2] + '/' + row[4]).join() ===
    `WIN_BYPASS/Ali,PLACE/Ali,${dropsLogged[0][2]}/Ali,PLACE/Veli,${dropsLogged[1][2]}/Veli` &&
    moves.every(row => row[3] === playerId(row[4]) && row.at(-1) === 'ZOMBIE'));
  check('Devir ek işlem yaratmadı', rows('transactions').length === 2 &&
    rows('transactions').every(row => row.endsWith('| SUCCESS_BYPASS')));
}
(async () => {
  const props = fs.readFileSync(path.join(srv, 'server.properties'), 'utf8');
  if (!/^server-ip=127\.0\.0\.1$/m.test(props) || !/^level-name=world$/m.test(props) ||
      fs.existsSync(path.join(srv,'world')) || fs.existsSync(dir)) throw new Error('Boş yerel sunucu gerekli');
  if (noAudit || transferTest) {
    const config = fs.readFileSync(path.resolve(__dirname, '../../src/main/resources/config.yml'), 'utf8');
    const updated = transferTest
      ? config.replace(/^  owner-only: false$/m, '  owner-only: true')
      : config.replace(/^(audit-log:\r?\n  enabled: )true$/m, '$1false');
    if (config === updated) throw new Error('Varsayılan test ayarı bulunamadı');
    fs.mkdirSync(dir);
    fs.writeFileSync(path.join(dir, 'config.yml'), updated, { flag: 'wx' });
  }
  let bot = await login();
  H.cmd('op Ali');
  H.cmd('minecraft:setblock 3 -61 0 minecraft:stone');
  await H.sleep(500);
  const a = await win(bot, 1);
  const b = await win(bot, 2);
  check('Aynı tür ve konumda iki ayrı kimlik', a !== b);
  H.cmd('deop Ali');
  await H.sleep(500);
  if (region) await membership('Ali', true);
  await place(bot, a);
  bot.quit();
  await H.sleep(500);
  await H.stopServer();
  bot = await login();
  await blockIdentity(a);
  check('Yeniden başlatma sonrası ikinci eşya', rewards(bot).length === 1 && id(rewards(bot)[0]) === b);
  await bot.lookAt(target.offset(0.5, 0.5, 0.5), true);
  await H.sleep(300);
  const from = bot.chatLog.length;
  bot.chat('/sansspawner info');
  check('Bilgi komutunda aynı kimlik', await H.waitChat(bot, new RegExp(a), 5000, from));
  await equipPick(bot);
  await bot.dig(bot.blockAt(target));
  await H.sleep(600);
  H.cmd('minecraft:tp Ali 3.5 -60 0.5');
  await until(() => rewards(bot).length === 2, 'Eşya geri gelmedi');
  check('Geri almada kayıp ve çoğaltma yok', rewards(bot).every(it => it.count === 1) &&
    rewards(bot).map(id).sort().join() === [a,b].sort().join());
  H.cmd('minecraft:tp Ali 0.5 -60 0.5 0 0');
  await H.sleep(700);
  if (transferTest) {
    await transfer(bot, a, b);
    process.exit(H.summary() ? 1 : 0);
  }
  await place(bot, a);
  if (!noAudit) {
    await until(() => history().length >= 5, 'Kimlik kaydı eksik');
    check('Tek kimlikte dört hareket', history().filter(r => r.split(' | ')[1] === a)
      .map(r => r.split(' | ')[2]).join() === 'WIN_BYPASS,PLACE,DROP_SILK,PLACE');
    check('Ekonomi günlüğünde yalnızca iki kazanım', rows('transactions').length === 2 &&
      rows('transactions').every(r => r.endsWith('| SUCCESS_BYPASS')));
  }
  bot.quit();
  await H.sleep(500);
  await H.stopServer();
  // Kapanışta asenkron yazıcı kuyruğu boşaltıldıktan sonra kontrol et.
  if (noAudit) {
    check('Kimlik günlüğü oluşturulmadı', !fs.existsSync(path.join(dir, 'logs/spawner-identities.log')));
    check('İşlem günlüğü oluşturulmadı', !fs.existsSync(path.join(dir, 'logs/spawner-transactions.log')));
  }
  process.exit(H.summary() ? 1 : 0);
})().catch(async e => { console.error(e); await H.stopServer(); process.exit(2); });
