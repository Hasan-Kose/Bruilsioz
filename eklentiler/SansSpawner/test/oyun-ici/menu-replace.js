// Yerel ve boş bir Paper dünyasında, varsayılan bedel ve şanslarla çalışır.
const fs = require('fs');
const path = require('path');
const H = require('./harness');
const srv = process.env.SRV;
const lost = process.env.VAULT_LOST === '1';
const reject = process.env.VAULT_REJECT === '1';
const vaultFault = lost ? 'lost' : (reject ? 'reject' : null);
const dir = path.join(srv, 'plugins/SansSpawner');
const audit = path.join(dir, 'logs/spawner-transactions.log');
const rows = () => fs.existsSync(audit) ? fs.readFileSync(audit, 'utf8').split(/\r?\n/).filter(Boolean) : [];
const pos = new H.Vec3(0, -60, 2);
const items = bot => bot.inventory.items().filter(i => i.name === 'spawner').reduce((n, i) => n + i.count, 0);

async function waitFor(read, error) {
  const end = Date.now() + 15000;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() >= end) throw new Error(error);
    await H.sleep(100);
  }
}

async function balance(bot) {
  const line = await H.cmdWait('balance ' + bot.username, /Balance of (Ali|Veli): \$[\d,.]+/, 15000);
  if (!line?.includes('Balance of ' + bot.username + ':')) throw new Error('Bakiye okunamadı');
  return Number(line.split('$').pop().replace(/,/g, ''));
}

async function spawn(bots, at) {
  H.cmd('minecraft:setblock ' + at.toArray().join(' ') + ' minecraft:spawner{SpawnData:{entity:{id:"minecraft:zombie"}}}');
  await waitFor(() => bots.every(b => b.blockAt(at)?.name === 'spawner'), 'Spawner görünmüyor');
}

async function open(bot, at) {
  bot.setQuickBarSlot(8);
  bot.setControlState('sneak', true);
  try {
    await H.sleep(350);
    await bot.lookAt(at.offset(0.5, 0.5, 0.5), true);
    await bot.activateBlock(bot.blockAt(at));
    return await waitFor(() => {
      const w = bot.currentWindow;
      return w?.inventoryStart === 45 && w.slots[31] && w;
    }, 'Onay menüsü açılmadı');
  } finally {
    bot.setControlState('sneak', false);
  }
}

async function pay(bot, at, label) {
  const n = rows().length, before = await balance(bot), count = items(bot);
  await bot.clickWindow(31, 0, 0);
  await waitFor(() => !bot.currentWindow, 'Menü kapanmadı');
  await H.sleep(800);
  const log = rows().slice(n);
  H.check(label + ' tek işlem', log.length === 1 && log[0].includes(' | ' + bot.username + ' | ') &&
    log[0].includes(' | world ' + at.toArray().join(' ') + ' | ZOMBIE | cost=5000.00 | '));
  H.check(label + ' tek ücret', await balance(bot) === before - 5000);
  H.check(label + ' blok kaldırıldı', bot.blockAt(at).name === 'air');
  H.check(label + ' eşya sayısı sonuca uygun', /\| (SUCCESS|FAIL_DESTROY)$/.test(log[0]) &&
    items(bot) === count + Number(log[0].endsWith(' | SUCCESS')));
}

// Yeniden girişte boş envanteri, henüz gelmemiş envanter paketiyle karıştırma.
const hasStone = bot => bot.inventory.items().some(i => i.name === 'stone');

// İki durumda da çekim çağrısı yapılır. Yalnızca kayıp yanıtta sağlayıcı ücreti keser.
async function paymentAndDisconnect(ali, veli, window) {
  const mode = path.join(srv, 'vault-mode.txt');
  const from = veli.chatLog.length;
  const warning = lost ? 'Ödeme sonucu doğrulanamadı.' : 'İşlem reddedildi.';
  const start = ali.chatLog.length;
  fs.writeFileSync(mode, vaultFault, { flag: 'wx' });
  try {
    await ali.clickWindow(31, 0, 0);
    await waitFor(() => !ali.currentWindow && ali.chatLog.slice(start).some(s => s.includes(warning)),
      'Ali beklenen ödeme uyarısını almadı');
  } finally {
    fs.unlinkSync(mode);
  }
  const mark = H.lines.length;
  ali._client.socket.destroy();
  if (!await H.waitLine(/Ali left the game/, 10000, mark)) throw new Error('Ali çıkmadı');
  await waitFor(() => rows().length, 'Ödeme hatası kaydedilmedi');
  const reason = lost ? 'withdraw_unconfirmed: IllegalStateException' : 'İşlem reddedildi. Lütfen bekleyin.';
  H.check('Ali için zar atılmadan tek hata kaydedildi', rows().length === 1 &&
    rows()[0].includes(' | Ali | ') && rows()[0].endsWith('roll=- | ECONOMY_ERROR(' + reason + ')'));
  H.check('Veli aynı menüde ve blok yerinde', veli.currentWindow === window &&
    veli.blockAt(pos).name === 'spawner' && await balance(veli) === 100000);
  await pay(veli, pos, 'Vault hatası ve bağlantı kopması sonrası Veli');
  const returned = await H.joinBot('Ali');
  try {
    await waitFor(() => hasStone(returned) && returned.blockAt(pos), 'Dünya veya envanter yüklenmedi');
    H.check(lost ? 'Yeniden girişte Ali tek ücret ödedi' : 'Yeniden girişte Ali ücret ödemedi',
      await balance(returned) === (lost ? 95000 : 100000));
    H.check('Ali ödül almadı ve menüsü kapalı', !items(returned) && !returned.currentWindow);
    const calls = H.lines.filter(l => l.includes('[VaultFaults] withdraw invoked'));
    H.check('Ali için yalnızca bir çekim çağrısı', calls.length === 1 && calls[0].endsWith('withdraw invoked ' + vaultFault));
    H.check('İşlem tekrarlanmadı, blok geri gelmedi', rows().length === 2 &&
      returned.blockAt(pos).name === 'air' && await balance(veli) === 95000);
    H.check('Veli özel ödeme hatasını almadı', !veli.chatLog.slice(from).some(s =>
      /Ödeme alınamadı|İşlem reddedildi|Ödeme sonucu doğrulanamadı|Tekrar denemeden önce/.test(s)));
  } finally {
    returned.quit();
  }
}

(async () => {
  if (lost && reject) throw new Error('Tek bir Vault hata senaryosu seçin');
  const props = fs.readFileSync(path.join(srv, 'server.properties'), 'utf8');
  if (!/^server-ip=127\.0\.0\.1$/m.test(props) || !/^server-port=25599$/m.test(props) ||
      !/^level-name=world$/m.test(props) ||
      fs.existsSync(path.join(srv, 'world')) || fs.existsSync(dir)) throw new Error('Temiz yerel sunucu gerekli');
  if (vaultFault) {
    if (fs.existsSync(path.join(srv, 'vault-mode.txt'))) throw new Error('Temiz Vault test dizini gerekli');
    process.env.JAVA_TOOL_OPTIONS = (process.env.JAVA_TOOL_OPTIONS || '') + ' -Dsansspawner.vaultTest=true';
  }
  await H.startServer();
  if (vaultFault) await waitFor(() => H.lines.some(l => l.includes('Test provider active: true')),
    'VaultFaults etkinleşmedi');
  const ali = await H.joinBot('Ali'), veli = await H.joinBot('Veli');
  const bots = [ali, veli];
  for (const bot of bots) {
    H.cmd('deop ' + bot.username);
    H.cmd('minecraft:gamemode survival ' + bot.username);
    H.cmd('minecraft:tp ' + bot.username + (bot === ali ? ' 0.5' : ' 1.5') + ' -60 0.5 0 0');
    H.cmd('eco set ' + bot.username + ' 100000');
  }
  if (vaultFault) {
    H.cmd('minecraft:give Ali minecraft:stone 1');
    await waitFor(() => hasStone(ali), 'Kontrol taşı gelmedi');
  }
  await spawn(bots, pos);
  const old = await open(ali, pos);
  const veliWindow = await open(veli, pos);
  H.check('İki menü açıldı, ücret yok', !rows().length && await balance(ali) === 100000 &&
    await balance(veli) === 100000);
  if (vaultFault) {
    await paymentAndDisconnect(ali, veli, veliWindow);
    const rewards = veli.inventory.items().filter(i => i.name === 'spawner');
    veli.quit();
    await H.stopServer();
    // Günlük yazıcısı kapandıktan sonra geç gelen kayıtları da say.
    const history = path.join(dir, 'logs/spawner-identities.log');
    const ids = fs.existsSync(history) ? fs.readFileSync(history, 'utf8').split(/\r?\n/).filter(Boolean) : [];
    const log = rows();
    const uuid = /[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/;
    const id = H.text(rewards[0]?.customLore).match(uuid)?.[0];
    const entry = ids[0]?.split(' | ');
    H.check('Kapanışta yalnızca iki işlem var', log.length === 2);
    H.check('Kimlik kaydı Veli’nin ödülüyle tutarlı', log[1]?.endsWith(' | SUCCESS')
      ? rewards.length === 1 && rewards[0].count === 1 && id && ids.length === 1 &&
        entry[1] === id && entry[2] === 'WIN' && entry[4] === 'Veli' && entry[6] === 'ZOMBIE'
      : log[1]?.endsWith(' | FAIL_DESTROY') && !ids.length && !rewards.length);
    process.exit(H.summary() ? 1 : 0);
  }
  await pay(veli, pos, 'Veli ilk işlemde');
  await waitFor(() => bots.every(b => b.blockAt(pos).name === 'air'), 'Eski blok kaldırılmadı');
  await spawn(bots, pos);
  if (ali.currentWindow !== old) throw new Error('İlk menü açık kalmadı');
  const from = ali.chatLog.length;
  await ali.clickWindow(31, 0, 0);
  await waitFor(() => !ali.currentWindow, 'Eski menü kapanmadı');
  await H.sleep(800);
  H.check('Eski onay reddedildi', ali.chatLog.slice(from).some(s => s.includes('artık yerinde değil')));
  H.check('Eski menüden ücret çekilmedi', await balance(ali) === 100000 && await balance(veli) === 95000);
  H.check('Yeni işlem ve eşya yok', rows().length === 1 && items(ali) === 0);
  H.check('Yeni blok korundu', bots.every(b => b.blockAt(pos).name === 'spawner'));

  // Hatalı sürüm yeni bloğu da kaldırdıysa bağımsız konum testine temiz blokla devam et.
  if (ali.blockAt(pos).name === 'air') await spawn(bots, pos);
  const other = pos.offset(2, 0, 0);
  await spawn(bots, other);
  await open(veli, other);
  await open(ali, pos);
  await pay(ali, pos, 'Ali yeni menü');
  await pay(veli, other, 'Veli farklı konum');
  H.check('Üç işlem ve doğru bakiyeler', rows().length === 3 && await balance(ali) === 95000 &&
    await balance(veli) === 90000);

  // Ödeme reddedildiğinde ilk blok hâlâ yerinde, diğer menü geçerli kalmalı.
  await spawn(bots, pos);
  await open(ali, pos);
  await open(veli, pos);
  const n = rows().length, count = items(ali);
  H.cmd('eco set Ali 100');
  if (await balance(ali) !== 100) throw new Error('Test bakiyesi ayarlanamadı');
  await ali.clickWindow(31, 0, 0);
  await waitFor(() => !ali.currentWindow && rows().length > n, 'Ödeme reddi kaydedilmedi');
  H.check('Yetersiz bakiye için tek ret kaydı', rows().length === n + 1 &&
    rows()[n].includes(' | Ali | ') && rows()[n].endsWith(' | NO_MONEY'));
  H.check('Ret sonrasında ücret ve eşya yok', await balance(ali) === 100 && items(ali) === count);
  H.check('Ret sonrasında blok korundu', bots.every(b => b.blockAt(pos).name === 'spawner'));
  await pay(veli, pos, 'Ödeme reddinden sonra Veli');
  for (const bot of bots) bot.quit();
  await H.stopServer();
  process.exit(H.summary() ? 1 : 0);
})().catch(async e => { console.error(e); await H.stopServer(); process.exit(2); });
