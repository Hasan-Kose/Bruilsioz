// Yalnızca geçici, boş bir yerel Paper dünyası. İki kazanım ve yeniden başlatma.
const fs = require('fs');
const path = require('path');
const H = require('./harness');
const srv = process.env.SRV;
const dir = path.join(srv, 'plugins/SansSpawner');
const noAudit = process.env.NO_AUDIT === '1';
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
async function blockIdentity(expected) {
  const data = await H.cmdWait('data get block 3 -60 0', /following block data|not a block entity/);
  check('Blok kimliği, tür ve sahiplik', data?.includes('sansspawner:spawner_id') &&
    data.includes(expected) && data.includes('minecraft:zombie') && data.includes('sansspawner:owner'));
}
async function place(bot, key) {
  const item = rewards(bot).find(it => id(it) === key);
  await bot.equip(item, 'hand');
  await bot.placeBlock(bot.blockAt(target.offset(0, -1, 0)), new H.Vec3(0, 1, 0));
  await until(() => rewards(bot).length === 1 && bot.blockAt(target)?.name === 'spawner', 'Yerleştirilemedi');
  await blockIdentity(key);
}
(async () => {
  const props = fs.readFileSync(path.join(srv, 'server.properties'), 'utf8');
  if (!/^server-ip=127\.0\.0\.1$/m.test(props) || !/^level-name=world$/m.test(props) ||
      fs.existsSync(path.join(srv,'world')) || fs.existsSync(dir)) throw new Error('Boş yerel sunucu gerekli');
  if (noAudit) {
    const config = fs.readFileSync(path.resolve(__dirname, '../../src/main/resources/config.yml'), 'utf8');
    const disabled = config.replace(/^(audit-log:\r?\n  enabled: )true$/m, '$1false');
    if (config === disabled) throw new Error('Varsayılan günlük ayarı bulunamadı');
    fs.mkdirSync(dir);
    fs.writeFileSync(path.join(dir, 'config.yml'), disabled, { flag: 'wx' });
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
  H.cmd('minecraft:give Ali minecraft:diamond_pickaxe[enchantments={"minecraft:silk_touch":1}]');
  const pick = () => bot.inventory.items().find(it => it.name === 'diamond_pickaxe');
  await until(pick, 'Kazma yok');
  await bot.equip(pick(), 'hand');
  await bot.dig(bot.blockAt(target));
  await H.sleep(600);
  H.cmd('minecraft:tp Ali 3.5 -60 0.5');
  await until(() => rewards(bot).length === 2, 'Eşya geri gelmedi');
  check('Geri almada kayıp ve çoğaltma yok', rewards(bot).every(it => it.count === 1) &&
    rewards(bot).map(id).sort().join() === [a,b].sort().join());
  H.cmd('minecraft:tp Ali 0.5 -60 0.5 0 0');
  await H.sleep(700);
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
