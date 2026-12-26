// Yerel ve boş bir Paper dünyasında, varsayılan bedel ve şanslarla çalışır.
const fs = require('fs');
const path = require('path');
const H = require('./harness');
const srv = process.env.SRV;
const lost = process.env.VAULT_LOST === '1';
const series = process.env.CHUNK_CRASH_SAVE;
const checkpoint = process.env.VAULT_CRASH_SAVE;
const reject = process.env.VAULT_REJECT === '1';
const vaultFault = lost ? 'lost' : (reject ? 'reject' : null);
const dir = path.join(srv, 'plugins/SansSpawner');
const audit = path.join(dir, 'logs/spawner-transactions.log');
const rows = () => fs.existsSync(audit) ? fs.readFileSync(audit, 'utf8').split(/\r?\n/).filter(Boolean) : [];
const pos = new H.Vec3(0, -60, 2);
const uuid = /[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/;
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

async function spawn(bots, at, replacement = false) {
  const tag = replacement ? ',PublicBukkitValues:{"paperlab:replacement":1b}' : '';
  H.cmd('minecraft:setblock ' + at.toArray().join(' ') + ' minecraft:spawner{SpawnData:{entity:{id:"minecraft:zombie"}}' + tag + '}');
  await waitFor(() => bots.every(b => b.blockAt(at)?.name === 'spawner'), 'Spawner görünmüyor');
}

async function isReplacement() {
  const data = await H.cmdWait('minecraft:data get block ' + pos.toArray().join(' '),
    /following block data|not a block entity/);
  return data?.includes('"minecraft:zombie"') && /"paperlab:replacement":\s*1b\b/.test(data);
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

async function saveWorld() {
  if (!await H.cmdWait('minecraft:save-all flush', /Saved the game/, 30000)) {
    throw new Error('Geçici dünya kaydedilemedi');
  }
}

// PlaceholderAPI olmadan da diskteki sayaçların yeniden yüklendiğini doğrula.
async function checkStats(won) {
  for (const name of ['Ali', 'Veli', '']) {
    const attempts = name === 'Ali' ? 0 : 1;
    const wins = won ? attempts : 0;
    const label = name || 'ᴛᴏᴘʟᴀᴍ';
    const start = H.lines.length;
    const header = label + ' › ' + attempts + ' deneme, %' + (wins * 100) + ' başarı.';
    const detail = wins + ' kez tuttu, ' + (attempts ? '5.000' : '0') + ' ⛃ akçe ' +
      (name ? 'harcadı.' : 'eridi.');
    H.cmd(name ? 'sansspawner stats ' + name : 'sansspawner stats');
    await waitFor(() => H.lines.slice(start).some(l => l.includes(header)),
      label + ' sayacı beklenenden farklı');
    const index = H.lines.findIndex((line, i) => i >= start && line.includes(header));
    const line = await H.waitLine(/kez tuttu,/, 5000, index + 1);
    H.check(label + ' yeniden yüklenen başarı ve harcama', line?.endsWith(detail), line);
  }
}

async function checkRestart(history, id, won) {
  const files = [audit, history, path.join(dir, 'stats.yml')];
  const read = file => fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
  const before = files.map(read);
  const start = H.lines.length;
  await H.startServer();
  await waitFor(() => H.lines.slice(start).some(l => l.includes('Test provider active: true')),
    'VaultFaults yeniden etkinleşmedi');
  const ali = await H.joinBot('Ali'), veli = await H.joinBot('Veli');
  try {
    await waitFor(() => [ali, veli].every(bot => hasStone(bot) && bot.blockAt(pos)),
      'Yeniden başlatma sonrası dünya veya envanter yüklenmedi');
    H.check('İki bakiye de tek çekimle uyumlu', await balance(ali) === 95000 && await balance(veli) === 95000);
    if (checkpoint) console.log('Açılışta blok=' + veli.blockAt(pos).name +
      ' Veli spawner=' + items(veli) + ' beklenen=' + Number(won));
    if (checkpoint === 'replace') {
      H.check('Yeni blok iki botta da görünüyor ve eski menüler kapalı', [ali, veli].every(bot =>
        bot.blockAt(pos).name === 'spawner' && !bot.currentWindow));
      const menu = await open(veli, pos);
      veli.closeWindow(menu);
      H.check('Aynı konumda işaretli yeni zombi spawner korundu',
        await isReplacement());
      H.check('Yeni menüyü açıp kapatmak ücretsiz', await balance(veli) === 95000);
    } else {
      H.check('Eski blok ve menüler geri gelmedi', [ali, veli].every(bot =>
        bot.blockAt(pos).name === 'air' && !bot.currentWindow));
    }
    const reward = veli.inventory.items().find(i => i.name === 'spawner');
    H.check('Yeniden başlatmada ödül sayısı ve kimliği korundu', !items(ali) &&
      items(veli) === Number(won) && (!won || (id && H.text(reward.customLore).includes(id))));
    await checkStats(won);
  } finally {
    ali.quit();
    veli.quit();
  }
  await H.stopServer();
  H.check('İkinci açılışta yeniden çekim çağrısı yok',
    !H.lines.slice(start).some(l => l.includes('[VaultFaults] withdraw invoked')));
  H.check('İşlem, kimlik ve istatistik dosyaları değişmedi',
    before[0] && before[2] && files.every((file, i) => read(file) === before[i]));
}

// İki normal ödeme aynı chunk içinde. İlk konumdaki yeni blok ikinci işlemden önce kaydedilir.
async function chunkSeries(ali, veli) {
  const other = pos.offset(2, 0, 0);
  const bots = [ali, veli];
  await spawn(bots, other);
  await open(ali, pos);
  await pay(ali, pos, 'Ali ilk konum');
  await waitFor(() => veli.blockAt(pos)?.name === 'air', 'İlk blok kaldırılmadı');
  await spawn(bots, pos, true);
  await saveWorld();
  await open(veli, other);
  await pay(veli, other, 'Veli ikinci konum');
  if (series === 'after') await saveWorld();

  // Her iki envanter de kaydedilsin. İkinci dünya kaydı yalnızca "after" için istenir.
  for (const bot of bots) {
    const mark = H.lines.length;
    bot.quit();
    if (!await H.waitLine(new RegExp(bot.username + ' left the game'), 10000, mark)) {
      throw new Error(bot.username + ' çıkmadı');
    }
  }
  await H.crashServer();

  const history = path.join(dir, 'logs/spawner-identities.log');
  const read = file => fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  const files = [audit, history, path.join(dir, 'stats.yml')];
  const before = files.map(read);
  const log = rows();
  const wins = log.filter(line => line.endsWith(' | SUCCESS')).map(line => line.split(' | '));
  const ids = before[1].split(/\r?\n/).filter(Boolean).map(line => line.split(' | '));
  H.check('İki işlem ve her kazanıma ayrı kimlik', log.length === 2 &&
    ids.length === wins.length && new Set(ids.map(row => row[1])).size === wins.length);

  await H.startServer();
  const joined = [await H.joinBot('Ali'), await H.joinBot('Veli')];
  try {
    await waitFor(() => joined.every(b => hasStone(b) && b.blockAt(pos) && b.blockAt(other)),
      'İki konum veya envanter yüklenmedi');
    H.check('İlk konumdaki yeni spawner korundu', joined.every(b => b.blockAt(pos).name === 'spawner') &&
      await isReplacement());
    if (series === 'retry') {
      // Önce geri sarmayı kanıtla. Bloğun yokluğu sahte bir başarı sayılmasın.
      const second = joined[1];
      if (second.blockAt(other).name !== 'spawner') throw new Error('İkinci blok geri dönmedi');
      for (const b of [second, joined[0]]) {
        const start = b.chatLog.length;
        await open(b, other);
        await b.clickWindow(31, 0, 0);
        await waitFor(() => !b.currentWindow && b.chatLog.slice(start).some(line =>
          line.includes('Spawner kaydı doğrulanamadı. Ücret alınmadı.')), 'Tekrar onayı engellenmedi');
        H.check(b.username + ' tekrarında blok ve işlem sayısı korundu',
          b.blockAt(other).name === 'spawner' && rows().length === 2);
      }
    } else {
      H.check('İkinci konumdaki tüketilen blok geri gelmedi',
        joined.every(b => b.blockAt(other).name === 'air'), joined[1].blockAt(other).name);
    }
    for (const b of joined) {
      const name = b.username;
      const win = wins.find(row => row[2] === name);
      const entry = ids.find(row => row[4] === name);
      const reward = b.inventory.items().find(i => i.name === 'spawner');
      H.check(name + ' yalnız bir kez ödedi', await balance(b) === 95000);
      H.check(name + ' ödülü kendi işlemine ait', win
        ? items(b) === 1 && entry?.[2] === 'WIN' && entry[5] === win[3] &&
          entry[3] === win[1] && entry[6] === 'ZOMBIE' && entry[1] &&
          H.text(reward.customLore).match(uuid)?.[0] === entry[1]
        : !entry && !items(b));
    }
  } finally {
    for (const b of joined) b.quit();
  }
  await H.stopServer();
  H.check('İki işlemin günlükleri ve sayaçları değişmedi',
    before[2] && files.every((file, i) => read(file) === before[i]));
}

(async () => {
  if (series !== undefined && (vaultFault || checkpoint !== undefined || !['between', 'after', 'retry'].includes(series))) {
    throw new Error('CHUNK_CRASH_SAVE için Vault hata seçenekleri olmadan between, after veya retry gerekli');
  }
  if (checkpoint !== undefined && (!lost || !['before', 'logout', 'after', 'replace'].includes(checkpoint))) {
    throw new Error('VAULT_CRASH_SAVE için VAULT_LOST=1 ve before, logout, after veya replace gerekli');
  }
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
  if (vaultFault || series) {
    const recipients = reject ? [ali] : bots;
    for (const bot of recipients) H.cmd('minecraft:give ' + bot.username + ' minecraft:stone 1');
    await waitFor(() => recipients.every(hasStone), 'Kontrol taşı gelmedi');
  }
  await spawn(bots, pos);
  if (series) {
    await chunkSeries(ali, veli);
    process.exit(H.summary() ? 1 : 0);
  }
  if (checkpoint) await saveWorld();
  const old = await open(ali, pos);
  const veliWindow = await open(veli, pos);
  H.check('İki menü açıldı, ücret yok', !rows().length && await balance(ali) === 100000 &&
    await balance(veli) === 100000);
  if (vaultFault) {
    await paymentAndDisconnect(ali, veli, veliWindow);
    const rewards = veli.inventory.items().filter(i => i.name === 'spawner');
    if (checkpoint) {
      // Çıkışta Paper oyuncuyu dünyadan ayrı kaydedebilir.
      if (checkpoint === 'logout') {
        const mark = H.lines.length;
        veli.quit();
        if (!await H.waitLine(/Veli left the game/, 10000, mark)) throw new Error('Veli çıkmadı');
      } else if (checkpoint === 'after' || checkpoint === 'replace') {
        if (checkpoint === 'replace') await spawn([veli], pos, true);
        await saveWorld();
      }
      await H.crashServer();
      console.log('Geçici Paper süreci kesildi, senaryo: ' + checkpoint);
    } else {
      veli.quit();
      await H.stopServer();
    }
    // Süreç bittikten sonra günlükteki tüm kayıtları say.
    const history = path.join(dir, 'logs/spawner-identities.log');
    const ids = fs.existsSync(history) ? fs.readFileSync(history, 'utf8').split(/\r?\n/).filter(Boolean) : [];
    const log = rows();
    const id = H.text(rewards[0]?.customLore).match(uuid)?.[0];
    const entry = ids[0]?.split(' | ');
    H.check('Kapanışta yalnızca iki işlem var', log.length === 2);
    H.check('Kimlik kaydı Veli’nin ödülüyle tutarlı', log[1]?.endsWith(' | SUCCESS')
      ? rewards.length === 1 && rewards[0].count === 1 && id && ids.length === 1 &&
        entry[1] === id && entry[2] === 'WIN' && entry[4] === 'Veli' && entry[6] === 'ZOMBIE'
      : log[1]?.endsWith(' | FAIL_DESTROY') && !ids.length && !rewards.length);
    if (lost) await checkRestart(history, id, log[1]?.endsWith(' | SUCCESS'));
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
