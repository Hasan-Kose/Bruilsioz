const fs = require('fs');
const path = require('path');
const H = require('./harness');
const pos = new H.Vec3(0, -60, 2);
const audit = path.join(process.env.SRV, 'plugins/SansSpawner/logs/spawner-transactions.log');
const CONFIRM = 31;
const records = () => fs.existsSync(audit) ? fs.readFileSync(audit, 'utf8').split(/\r?\n/).filter(Boolean) : [];
const items = bot => bot.inventory.items().filter(i => i.name === 'spawner').reduce((n, i) => n + i.count, 0);

// Komutun sunucuda tamamlanmasıyla botun güncellemeyi alması aynı anda olmayabilir.
async function waitFor(read, error) {
  const deadline = Date.now() + 15000;
  let value;
  while (!(value = read())) {
    if (Date.now() >= deadline) throw new Error(error);
    await H.sleep(100);
  }
  return value;
}

async function join(name) {
  const bot = await H.joinBot(name);
  H.cmd(`minecraft:tp ${name} 0.5 -60 0.5 0 0`);
  await waitFor(() => bot.entity.position.distanceTo(new H.Vec3(0.5, -60, 0.5)) < 1,
    'Bot test alanına ışınlanamadı');
  return bot;
}

async function balance(bot) {
  // Hata izlerindeki sınıf adları da $1 gibi sayılar içerebilir.
  const reply = new RegExp('INFO\\]: Balance of ' + bot.username + ': \\$([0-9,]+(?:\\.[0-9]+)?)$');
  const line = await H.cmdWait('balance ' + bot.username, reply);
  if (!line) throw new Error('Bakiye okunamadı');
  return Number(line.match(reply)[1].replace(/,/g, ''));
}

async function open(bot) {
  await waitFor(() => bot.blockAt(pos)?.name === 'spawner', 'Spawner bota ulaşmadı');
  bot.setControlState('sneak', true);
  try {
    await H.sleep(300);
    await bot.lookAt(pos.offset(0.5, 0.5, 0.5), true);
    await bot.activateBlock(bot.blockAt(pos));
    const w = await waitFor(() => bot.currentWindow, 'Onay menüsü açılmadı');
    if (w.inventoryStart !== 45) throw new Error('Beklenmeyen menü');
    await waitFor(() => bot.currentWindow === w && w.slots[CONFIRM], 'Onay kartı yüklenmedi');
  } finally {
    bot.setControlState('sneak', false);
  }
}

async function spawn() {
  H.cmd('setblock 0 -60 2 minecraft:spawner{SpawnData:{entity:{id:"minecraft:zombie"}}}');
  await H.sleep(500);
}

const mode = m => fs.writeFileSync(path.join(process.env.SRV, 'vault-mode.txt'), m);
const calls = m => H.lines.filter(line => line.endsWith('withdraw invoked ' + m)).length;

async function papi(key) {
  const line = await H.cmdWait('papi parse Ali %sansspawner_' + key + '%', /INFO\]: [\d.]+$/);
  return line && line.split('INFO]: ').pop();
}

async function setAccess(allow) {
  const reply = new RegExp('Set sansspawner\\.use to ' + allow + ' for ali', 'i');
  if (!await H.cmdWait('lp user Ali permission set sansspawner.use ' + allow, reply, 10000)) {
    throw new Error('LuckPerms yetki değişikliğini doğrulamadı');
  }
}

async function startLab() {
  const from = H.lines.length;
  await H.startServer();
  await waitFor(() => H.lines.slice(from).some(l => l.includes('Test provider active: true')),
    'VaultFaults bu açılışta etkinleşmedi');
  return from;
}

async function confirm(bot, fault) {
  const start = bot.chatLog.length;
  mode(fault);
  try {
    await bot.clickWindow(CONFIRM, 0, 0);
    await waitFor(() => !bot.currentWindow && bot.chatLog.length > start, 'Onay yanıtı gelmedi');
    await H.sleep(850);
    return bot.chatLog.slice(start).join(' ');
  } finally {
    mode('');
  }
}

(async () => {
  const props = fs.readFileSync(path.join(process.env.SRV, 'server.properties'), 'utf8');
  if (!/^server-ip=127\.0\.0\.1$/m.test(props) || !/^level-name=world$/m.test(props) ||
      fs.existsSync(path.join(process.env.SRV, 'world')) || records().length) {
    throw new Error('Boş, yerel test sunucusu gerekli');
  }
  process.env.JAVA_TOOL_OPTIONS = (process.env.JAVA_TOOL_OPTIONS || '') + ' -Dsansspawner.vaultTest=true';
  mode('');
  await startLab();
  const ali = await join('Ali');
  H.cmd('deop Ali'); H.cmd('gamemode survival Ali'); H.cmd('eco set Ali 100000');
  H.cmd('minecraft:give Ali minecraft:diamond_pickaxe[enchantments={"excellentenchants:silk_spawner":1,"minecraft:silk_touch":1,"minecraft:efficiency":4}]');
  const toolItem = await waitFor(() => ali.inventory.items().find(i => i.name === 'diamond_pickaxe'),
    'Test kazması 15 saniye içinde envantere gelmedi');
  await ali.equip(toolItem, 'hand');
  const tool = await H.cmdWait('data get entity Ali SelectedItem', /following entity data/);
  H.check('Üç büyü birlikte', tool && ['silk_spawner', 'silk_touch', 'efficiency'].every(k => tool.includes(k)));
  await spawn();
  await open(ali);
  const lore = ali.currentWindow.slots.slice(0, 45).filter(Boolean).flatMap(i => i.customLore || []).map(H.text).join(' ');
  H.check('Tek İpeksi Dokunuş bonusu', lore.includes('Bu denemede kazanma payı %75.'));
  await setAccess(false);
  await H.sleep(700);
  H.check('Menüde yetki kalkınca onay reddedildi', /yetkiniz yok/.test(await confirm(ali, '')));
  H.check('Yetki kaybında işlem yok', await balance(ali) === 100000 && !records().length && ali.blockAt(pos).name === 'spawner');
  await setAccess(true);
  await H.sleep(800);

  mode('read');
  const from = ali.chatLog.length;
  try { await open(ali); } catch (e) { if (e.message !== 'Onay menüsü açılmadı') throw e; }
  H.check('Bakiye okunamayınca uyarı', !ali.currentWindow && /Bakiye okunamadı/.test(ali.chatLog.slice(from).join(' ')));
  if (ali.currentWindow) ali.closeWindow(ali.currentWindow);
  mode('');
  for (const fault of ['has', 'throw', 'null', 'reject']) {
    await open(ali);
    const start = records().length;
    const msg = await confirm(ali, fault);
    if (fault === 'reject') {
      const lines = msg.split(/\r?\n/);
      H.check('Vault ret gerekçesi tek satırda, girinti ve noktalama doğru', lines.length === 2 &&
        lines[0].endsWith('Ödeme alınamadı, hiçbir şey değişmedi. (✘)') &&
        lines[1] === ' '.repeat(18) + 'ɴᴇᴅᴇɴ › İşlem reddedildi. Lütfen bekleyin.', msg);
      H.check('Ret gerekçesinin tamamı tek kayıtta', records()[start]?.endsWith(
        'ECONOMY_ERROR(İşlem reddedildi. Lütfen bekleyin.)'));
    } else {
      const warning = fault === 'has' ? /Bakiye okunamadı/ : /Ödeme sonucu doğrulanamadı/;
      H.check(fault + ' hata bildirimi', warning.test(msg), msg);
    }
    H.check(fault + ' işlem günlüğü', records().length === start + 1 && records()[start].includes('roll=- | ECONOMY_ERROR('));
    H.check(fault + ' blok, bakiye ve eşya korundu', await balance(ali) === 100000 && ali.blockAt(pos).name === 'spawner' && items(ali) === 0);
    H.check(fault + ' çekim çağrısı sayısı', calls(fault) === (fault === 'has' ? 0 : 1));
  }
  H.check('Reddedilen işlemler sayaçlara girmedi', await papi('attempts') === '0');

  // Gerçek çekim başarılı, yalnızca sonuç mesajının bakiye sorgusu başarısız.
  const start = records().length;
  await open(ali);
  const msg = await confirm(ali, 'post');
  H.check('Ödeme sonrası mesaj', /Şans yaver gitti|Şans gülmedi/.test(msg), msg);
  H.check('Tek çekim', await balance(ali) === 95000 && calls('post') === 1);
  H.check('Tek kayıt', records().length === start + 1 && /\| (SUCCESS|FAIL_DESTROY)$/.test(records()[start]));
  H.check('Sonuçla tutarlı teslim', ali.blockAt(pos).name === 'air' && items(ali) === (msg.includes('yaver gitti') ? 1 : 0));
  H.check('PAPI oyuncu ve sunucu sayacı', await papi('attempts') === '1' && await papi('server_attempts') === '1');
  H.check('PAPI harcama', await papi('spent_raw') === '5000.00');

  // Sağlayıcı parayı çekti, ancak çağırana yanıt veremedi.
  await spawn();
  const count = items(ali);
  await open(ali);
  H.check('Kayıp yanıt bildirildi', /Ödeme sonucu doğrulanamadı/.test(await confirm(ali, 'lost')));
  H.check('Kayıp yanıtta ikinci çekim yok', calls('lost') === 1 && await balance(ali) === 90000);
  H.check('Kayıp yanıtta blok ve eşya korundu', ali.blockAt(pos).name === 'spawner' && items(ali) === count);
  H.check('Kayıp yanıt inceleme için kaydedildi', records().length === start + 2 &&
    records().at(-1).includes('roll=- | ECONOMY_ERROR(withdraw_unconfirmed:'));
  H.check('Doğrulanmayan çekimde zar atılmadı', await papi('attempts') === '1' && await papi('spent_raw') === '5000.00');

  // Sağlayıcı iki kez tahsil etti, ancak yalnızca ilk denemenin ödemesi doğrulandı.
  const transactions = fs.readFileSync(audit, 'utf8');
  const identityLog = path.join(path.dirname(audit), 'spawner-identities.log');
  const identities = () => fs.existsSync(identityLog) ? fs.readFileSync(identityLog, 'utf8') : '';
  const history = identities();
  const key = history.split(' | ')[1];
  const rewardMatches = bot => {
    if (count === 0) return !history && items(bot) === 0;
    const reward = bot.inventory.items().find(i => i.name === 'spawner');
    return items(bot) === 1 && history.trim().split(/\r?\n/).length === 1 &&
      history.includes(' | WIN | ') && key && H.text(reward.customLore).includes(key);
  };
  H.check('Kayıp yanıt öncesindeki ödül sayısı ve kimlik kaydı tutarlı', rewardMatches(ali));
  ali.quit();
  await H.sleep(500);
  await H.stopServer();
  const reboot = await startLab();
  const returned = await join('Ali');
  await waitFor(() => returned.blockAt(pos) && returned.inventory.items().some(i => i.name === 'diamond_pickaxe'),
    'Dünya veya envanter yüklenmedi');
  H.check('Kayıp yanıttan sonra blok, ödül sayısı ve kimlik korundu',
    returned.blockAt(pos).name === 'spawner' && rewardMatches(returned));
  for (const prefix of ['', 'server_']) {
    const scope = prefix ? 'Sunucu' : 'Oyuncu';
    H.check(scope + ' sayacında yalnızca doğrulanan deneme var',
      await papi(prefix + 'attempts') === '1' && await papi(prefix + 'successes') === String(count) &&
      await papi(prefix + 'spent_raw') === '5000.00');
  }
  H.check('Yeniden başlatmada bakiye korundu ve çekim tekrarlanmadı',
    await balance(returned) === 90000 && !H.lines.slice(reboot).some(l => l.includes('withdraw invoked')));
  returned.quit();
  await H.sleep(500);
  await H.stopServer();
  H.check('Kayıp yanıt dahil işlem ve kimlik günlükleri değişmedi',
    fs.readFileSync(audit, 'utf8') === transactions && identities() === history);
  H.check('İşlenmemiş olay hatası yok', !H.lines.some(l => l.includes('Could not pass event') && l.includes('SansSpawner')));
  process.exit(H.summary() ? 1 : 0);
})().catch(async e => { console.error(e); await H.stopServer(); process.exit(2); });
