// Yerel ve boş bir Paper dünyasında, varsayılan bedel ve şanslarla çalışır.
const fs = require('fs');
const path = require('path');
const H = require('./harness');
const srv = process.env.SRV;
const dir = path.join(srv, 'plugins/SansSpawner');
const config = path.join(dir, 'config.yml');
const audit = path.join(dir, 'logs/spawner-transactions.log');
const rows = () => fs.existsSync(audit) ? fs.readFileSync(audit, 'utf8').split(/\r?\n/).filter(Boolean) : [];
const pos = new H.Vec3(0, -60, 2);
const prompt = /\[AB\].*içinde yine Shift/;
const blocked = /Doğal spawner için Shift \+ sağ tıklayın/;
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

async function balance() {
  const line = await H.cmdWait('balance Ali', /Balance of Ali: \$[\d,.]+/, 15000);
  if (!line) throw new Error('Bakiye okunamadı');
  return Number(line.split('$').pop().replace(/,/g, ''));
}

async function reload(text) {
  fs.writeFileSync(config, text);
  if (!await H.cmdWait('sansspawner reload', /yenilendi/, 15000)) throw new Error('Ayarlar yüklenmedi');
}

async function spawn(bot) {
  H.cmd('minecraft:setblock 0 -60 2 minecraft:spawner{SpawnData:{entity:{id:"minecraft:zombie"}}}');
  await waitFor(() => bot.blockAt(pos)?.name === 'spawner', 'Spawner oluşmadı');
}

async function interact(bot) {
  bot.setControlState('sneak', true);
  try {
    await H.sleep(350);
    await bot.lookAt(pos.offset(0.5, 0.5, 0.5), true);
    await bot.activateBlock(bot.blockAt(pos));
    await H.sleep(350);
  } finally {
    bot.setControlState('sneak', false);
  }
}

async function dig(bot) {
  const from = bot.chatLog.length;
  const before = rows().length;
  await bot.dig(bot.blockAt(pos));
  await waitFor(() => bot.currentWindow || rows().length > before ||
    bot.chatLog.slice(from).some(s => prompt.test(s) || blocked.test(s)), 'Kırma girişimine yanıt gelmedi');
  await H.sleep(700);
  return bot.chatLog.slice(from).some(s => blocked.test(s));
}

async function checkBreak(bot, label) {
  const money = await balance(), count = items(bot), start = rows().length;
  const warned = await dig(bot);
  H.check(label + ' sağ tık uyarısı verdi', warned && !bot.currentWindow);
  H.check(label + ' bakiye ve işlem kaydı değişmedi', await balance() === money && rows().length === start);
  H.check(label + ' blok ve eşya korundu', bot.blockAt(pos).name === 'spawner' && items(bot) === count &&
    !Object.values(bot.entities).some(e => e.name === 'item' && e.position.distanceTo(pos) < 5));
}

(async () => {
  const props = fs.readFileSync(path.join(srv, 'server.properties'), 'utf8');
  if (!/^server-ip=127\.0\.0\.1$/m.test(props) || fs.existsSync(path.join(srv, 'world')) ||
      fs.existsSync(dir)) throw new Error('127.0.0.1 üzerinde temiz test sunucusu gerekli');
  await H.startServer();
  const original = fs.readFileSync(config, 'utf8');
  try {
    // Yavaş sunucuda da her iki kırma denemesi aynı onay süresine sığmalı.
    await reload(original.replace('confirm-mode: "GUI"', 'confirm-mode: "CLICK_TWICE"')
      .replace('confirm-seconds: 5', 'confirm-seconds: 30'));
    const bot = await H.joinBot('Ali');
    H.cmd('deop Ali');
    H.cmd('minecraft:gamemode survival Ali');
    H.cmd('minecraft:tp Ali 0.5 -60 0.5 0 0');
    H.cmd('eco set Ali 100000');
    const enchants = process.env.EE_TOOL === '1'
      ? '[enchantments={"excellentenchants:silk_spawner":1,"minecraft:silk_touch":1,"minecraft:efficiency":4}]'
      : '';
    H.cmd('minecraft:give Ali minecraft:diamond_pickaxe' + enchants);
    await bot.equip(await waitFor(() => bot.inventory.items().find(i => i.name === 'diamond_pickaxe'),
      'Kazma envantere gelmedi'), 'hand');
    if (enchants) {
      const held = await H.cmdWait('data get entity Ali SelectedItem', /following entity data/, 15000);
      H.check('Üç büyü birlikte', held && ['excellentenchants:silk_spawner', 'silk_touch', 'efficiency']
        .every(id => held.includes(id)));
    }
    await spawn(bot);
    async function firstClick(label) {
      const from = bot.chatLog.length;
      await interact(bot);
      H.check(label + ' teklif verdi', await H.waitChat(bot, prompt, 12000, from));
      H.check(label + ' ücretsiz', await balance() === 100000 && !rows().length &&
        bot.blockAt(pos).name === 'spawner' && items(bot) === 0);
    }

    await firstClick('İlk sağ tık');
    await checkBreak(bot, 'Sağ tıktan sonra kırma');
    await firstClick('Kırmadan sonraki ilk sağ tık');
    await checkBreak(bot, 'İlk kırma');
    await checkBreak(bot, 'İkinci kırma');
    await checkBreak(bot, 'Üçüncü kırma');
    await firstClick('Art arda kırmalardan sonraki ilk sağ tık');
    await interact(bot);
    await waitFor(() => rows().length, 'İkinci sağ tık işlenmedi');
    await H.sleep(900);
    const log = rows();
    H.check('İkinci sağ tıkla tek ödeme', await balance() === 95000 && log.length === 1);
    H.check('Onay sonucu blok ve eşya ile tutarlı', bot.blockAt(pos).name === 'air' &&
      /\| (SUCCESS|FAIL_DESTROY)$/.test(log[0]) && items(bot) === Number(log[0].endsWith(' | SUCCESS')));
    await reload(original);
    await spawn(bot);
    const money = await balance(), n = rows().length;
    await dig(bot);
    H.check('GUI modunda kırma menüyü açtı', bot.currentWindow?.inventoryStart === 45);
    if (bot.currentWindow) await bot.clickWindow(40, 0, 0);
    await H.sleep(600);
    H.check('GUI iptalinde ödeme yok', !bot.currentWindow && await balance() === money &&
      rows().length === n && bot.blockAt(pos).name === 'spawner');
    bot.quit();
  } finally {
    fs.writeFileSync(config, original);
  }
  await H.stopServer();
  process.exit(H.summary() ? 1 : 0);
})().catch(async e => { console.error(e); await H.stopServer(); process.exit(2); });
