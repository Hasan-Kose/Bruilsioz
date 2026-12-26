// Yerel ve boş bir Paper dünyasında, varsayılan bedel ve şanslarla çalışır.
const fs = require('fs');
const path = require('path');
const H = require('./harness');
const { simplify } = require('prismarine-nbt');
const srv = process.env.SRV;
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

async function spawn(bots, at, mob = 'zombie') {
  H.cmd('minecraft:setblock ' + at.toArray().join(' ') + ' minecraft:spawner{SpawnData:{entity:{id:"minecraft:' + mob + '"}}}');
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

const file = path.join(dir, 'messages.yml');
function customMessages(original) {
  return original.replaceAll('<#FFAA00>⚠</#FFAA00>', '<#52B7EF>⚠</#52B7EF>')
    .replace(/^  info-name:.*$/m, '  info-name: "<gray>Deneme <balance>"')
    .replace(/^  cancel-lore:\r?\n(?:    - .*\r?\n)+/m, '  cancel-lore: []\n')
    .replace('Bu doğal spawner\'ı şansla alabilirsiniz.', 'Deneme <balance>');
}

async function reload(text) {
  fs.writeFileSync(file, text);
  if (!await H.cmdWait('sansspawner reload', /yenilendi/, 15000)) throw new Error('Mesajlar yüklenemedi');
}

// Aynı şablon farklı türlerde yeniden ölçülmeli. Çeviri anahtarını istemci çözer.
async function inspectNames(bot, original) {
  const cave = pos.offset(-1, 0, 0), villager = pos.offset(1, 0, 0);
  await spawn([bot], cave, 'cave_spider');
  await spawn([bot], villager, 'zombie_villager');
  await reload(original.replace(/^  info-name:.*$/m, '  info-name: "<white><mob>"')
    .replace("Bu doğal spawner'ı şansla alabilirsiniz.", 'Kazanabileceğiniz eşya <mob>'));
  const before = await balance(bot);
  async function read(at, name, key) {
    const w = await open(bot, at);
    const card = w.slots[4];
    const lines = card.customLore.map(line => H.text(line));
    H.check(name + ' bilgi kartı', H.text(card.customName).trim() === name &&
      lines[1].trim() === 'Kazanabileceğiniz eşya ' + name);
    if (key) {
      const translated = part => part.translate === key || part.extra?.some(translated);
      H.check('Çeviri anahtarı hem başlıkta hem açıklamada korundu',
        translated(simplify(card.customName)) && translated(simplify(card.customLore[1])));
    }
    H.check(name + ' aynı uzunlukta üst ve alt çizgi', /^ +$/.test(lines[0]) && lines[0] === lines.at(-1));
    await bot.clickWindow(40, 0, 0);
    await waitFor(() => !bot.currentWindow, 'Menü kapanmadı');
    return lines[0].length;
  }
  const short = await read(pos, 'Zombi Spawnerı');
  const long = await read(cave, 'Mağara Örümceği Spawnerı');
  const key = 'entity.minecraft.zombie_villager';
  await read(villager, key + ' Spawnerı', key);
  const again = await read(pos, 'Zombi Spawnerı');
  H.check('Çerçeve uzun adla genişleyip kısa adla eski boyuna döndü', long > short && again === short);
  H.check('Tür değişimlerinde bakiye korundu', await balance(bot) === before);
}

// Aynı şablon iki açık menüde farklı bakiyeleri ve ana el bonuslarını göstermeli.
async function inspectTogether(ali, veli) {
  const bots = [ali, veli];
  const pick = 'minecraft:diamond_pickaxe[enchantments={"minecraft:silk_touch":1}]';
  for (const owner of bots) {
    for (const bot of bots) {
      H.cmd('minecraft:item replace entity ' + bot.username + ' hotbar.8 with ' + (bot === owner ? pick : 'minecraft:air'));
    }
    await waitFor(() => bots.every(bot => bot === owner
      ? bot.heldItem?.name === 'diamond_pickaxe' : !bot.heldItem), 'Kazma değişmedi');
    const windows = await Promise.all(bots.map(bot => open(bot, pos)));
    await waitFor(() => windows.every(w => w.slots[25]?.name === 'red_stained_glass_pane'), 'Göstergeler tamamlanmadı');
    for (const [i, bot] of bots.entries()) {
      const w = windows[i];
      const win = bot === owner ? 75 : 65;
      const lose = 100 - win;
      const money = bot === ali ? '321' : '12.345';
      H.check(bot.username + ' iki menü açıkken kendi bakiyesi', bot.currentWindow === w &&
        H.text(w.slots[4].customName).trim() === 'Deneme ' + money + ' ⛃' &&
        H.text(w.slots[4].customLore).includes('Deneme ' + money + ' ⛃'));
      H.check(bot.username + ' kartlarda kendi şansı %' + win,
        H.text(w.slots[13].customLore).includes('kazanma payı %' + win + '.') &&
        H.text(w.slots[15].customLore).includes('kaybetme payı %' + lose + '.'));
      H.check(bot.username + ' göstergede kendi şansı %' + win,
        H.text(w.slots[19].customName).endsWith('%' + win) &&
        H.text(w.slots[25].customName).endsWith('%' + lose));
    }
    await Promise.all(bots.map(bot => bot.clickWindow(40, 0, 0)));
    await waitFor(() => bots.every(bot => !bot.currentWindow), 'Menüler kapanmadı');
    H.check('İki iptalden sonra bakiyeler korundu', await balance(ali) === 321 && await balance(veli) === 12345);
  }
  H.cmd('minecraft:item replace entity ' + veli.username + ' hotbar.8 with minecraft:air');
  await waitFor(() => !veli.heldItem, 'Kazma kaldırılmadı');
}

// İstemciye gönderilen metinde renk üst bileşenden miras alınabilir.
function hasSymbol(item, symbol, color) {
  const matches = [];
  function visit(part, inherited) {
    const current = part.color ?? inherited;
    const text = typeof part === 'string' ? part : part.text;
    if (text?.includes(symbol)) matches.push(current);
    for (const child of part.extra ?? []) visit(child, current);
  }
  for (const line of item.customLore) visit(simplify(line));
  // Adventure, #FFAA00 rengini adlandırılmış Minecraft rengi olarak da gönderir.
  const actual = matches[0] === 'gold' ? '#FFAA00' : matches[0]?.toUpperCase();
  if (matches.length !== 1 || actual !== color) {
    console.log('Beklenen', symbol, color, 'alınan', matches);
    return false;
  }
  return true;
}

async function inspect(bot, amount, label) {
  H.cmd('eco set ' + bot.username + ' ' + amount);
  if (await balance(bot) !== amount) throw new Error('Test bakiyesi ayarlanamadı');
  const w = await open(bot, pos);
  await waitFor(() => /^(lime|red)_stained_glass_pane$/.test(w.slots[25]?.name), 'Gösterge tamamlanmadı');
  const money = amount.toLocaleString('tr-TR');
  const lore = H.text(w.slots[16].customLore);
  H.check(bot.username + ' güncel bakiye', lore.includes('Hesabınızda ' + money + ' '), lore);
  const affordable = amount >= 5000;
  const warning = label ? '#52B7EF' : '#FFAA00';
  H.check(bot.username + ' risk kartında uyarı rengi ' + warning, hasSymbol(w.slots[15], '⚠', warning));
  H.check(bot.username + ' bakiyeye uygun durum rengi', affordable
    ? hasSymbol(w.slots[16], '✔', '#5CFF8A') : hasSymbol(w.slots[16], '✘', '#F35F67'));
  H.check(bot.username + ' onay kartında uyarı veya ret rengi', affordable
    ? hasSymbol(w.slots[31], '⚠', warning) : hasSymbol(w.slots[31], '✘', '#F35F67'));
  const difference = Math.abs(amount - 5000).toLocaleString('tr-TR');
  const expected = affordable ? 'Denemeden sonra ' + difference + ' ⛃ kalır.' : 'Deneme için ' + difference + ' ⛃ akçe eksik.';
  H.check(bot.username + ' kalan veya eksik akçe', lore.includes(expected), expected);
  H.check(bot.username + ' onay durumu', w.slots[31].name === (affordable ? 'lime_concrete' : 'gray_concrete'));
  const glint = w.slots[31].components.some(c => c.type === 'enchantment_glint_override' && c.data === true);
  H.check(bot.username + ' onay parıltısı', glint === affordable);
  const cancel = w.slots[40];
  H.check(bot.username + ' vazgeç kartının adı ve açıklaması', cancel?.name === 'barrier' &&
    !!H.text(cancel.customName).trim() && (label ? !cancel.customLore?.length : !!H.text(cancel.customLore).trim()));
  if (label) {
    H.check(bot.username + ' özel başlık', H.text(w.slots[4].customName).trim() === label + ' ' + money + ' ⛃');
    H.check(bot.username + ' özel satır', H.text(w.slots[4].customLore).includes(label + ' ' + money + ' ⛃'));
  }
  const snapshot = JSON.stringify(w.slots.slice(0, 45).map(it => it && [it.name, it.count, it.components]),
    (_, value) => typeof value === 'bigint' ? String(value) : value);
  await bot.clickWindow(40, 0, 0);
  await waitFor(() => !bot.currentWindow, 'Menü kapanmadı');
  H.check(bot.username + ' vazgeçince bakiye korundu', await balance(bot) === amount);
  return snapshot;
}

(async () => {
  const props = fs.readFileSync(path.join(srv, 'server.properties'), 'utf8');
  if (!/^server-ip=127\.0\.0\.1$/m.test(props) || !/^server-port=25599$/m.test(props) ||
      !/^level-name=world$/m.test(props) ||
      fs.existsSync(path.join(srv, 'world')) || fs.existsSync(dir)) throw new Error('Temiz yerel sunucu gerekli');
  const customStart = process.env.CUSTOM_START === '1';
  let original;
  if (customStart) {
    original = fs.readFileSync(path.join(__dirname, '../../src/main/resources/messages.yml'), 'utf8');
    fs.mkdirSync(dir);
    fs.writeFileSync(file, customMessages(original), { flag: 'wx' });
  }
  await H.startServer();
  if (!customStart) original = fs.readFileSync(file, 'utf8');
  const ali = await H.joinBot('Ali'), veli = await H.joinBot('Veli');
  const bots = [ali, veli];
  try {
    for (const bot of bots) {
      H.cmd('deop ' + bot.username);
      H.cmd('minecraft:gamemode survival ' + bot.username);
      H.cmd('minecraft:tp ' + bot.username + (bot === ali ? ' 0.5' : ' 1.5') + ' -60 0.5 0 0');
    }
    await spawn(bots, pos);
    if (customStart) {
      await inspect(ali, 12345, 'Deneme');
      await inspect(veli, 321, 'Deneme');
      await reload(original);
    }
    const a = await inspect(ali, 12345);
    const b = await inspect(veli, 321);
    // Aynı oyuncuda bir akçe eksikten tam bedele geçişte eski kilit ve metin kalmamalı.
    await inspect(ali, 4999);
    await inspect(ali, 5000);
    await reload(customMessages(original));
    await inspect(ali, 321, 'Deneme');
    await inspect(veli, 12345, 'Deneme');
    await inspectTogether(ali, veli);
    await inspectNames(ali, original);
    await reload(original);
    H.check('Bakiye değişince düşük bakiye menüsü aynı', await inspect(ali, 321) === b);
    H.check('Geri yüklenen normal menü aynı', await inspect(veli, 12345) === a);
    H.check('İşlem, ödül ve ücret yok', !rows().length && bots.every(bot => items(bot) === 0) &&
      await balance(ali) === 321 && await balance(veli) === 12345);
  } finally {
    fs.writeFileSync(file, original);
    for (const bot of bots) bot.quit();
  }
  await H.sleep(500);
  await H.stopServer();
  process.exit(H.summary() ? 1 : 0);
})().catch(async e => { console.error(e); await H.stopServer(); process.exit(2); });
