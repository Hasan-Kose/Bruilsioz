// Temiz yerel Paper sunucusunda node bar-reconnect.js veya ABRUPT=1 node bar-reconnect.js.
const fs = require('fs');
const path = require('path');
const H = require('./harness');
const srv = process.env.SRV;
const dir = path.join(srv, 'plugins/SansSpawner');
const audit = path.join(dir, 'logs/spawner-transactions.log');
const rows = () => fs.existsSync(audit) ? fs.readFileSync(audit, 'utf8').split(/\r?\n/).filter(Boolean) : [];
const pos = new H.Vec3(0, -60, 2);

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
  H.cmd('minecraft:setblock ' + at.toArray().join(' ') + ' minecraft:spawner{SpawnData:{entity:{id:"minecraft:blaze"}}}');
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

function hasBar(bot, player) {
  return bot.bossBars.some(b => H.text(b.title).includes(player + ' › Blaze Spawnerı'));
}

(async () => {
  const props = fs.readFileSync(path.join(srv, 'server.properties'), 'utf8');
  if (!/^server-ip=127\.0\.0\.1$/m.test(props) || !/^level-name=world$/m.test(props) ||
      fs.existsSync(path.join(srv, 'world')) || fs.existsSync(dir)) throw new Error('Temiz yerel sunucu gerekli');
  await H.startServer();
  const ali = await H.joinBot('Ali'), veli = await H.joinBot('Veli');
  const bots = [ali, veli];
  for (const bot of bots) {
    H.cmd('deop ' + bot.username);
    H.cmd('minecraft:gamemode survival ' + bot.username);
    H.cmd('minecraft:tp ' + bot.username + (bot === ali ? ' 0.5' : ' 1.5') + ' -60 0.5 0 0');
    H.cmd('eco set ' + bot.username + ' 100000');
  }
  // Blaze için her iki sonuçta da genel çubuk oluşur. Yalnızca izleyici önizleme yapar.
  H.cmd('op Veli');
  await spawn(bots, pos);
  await open(ali, pos);
  await ali.clickWindow(31, 0, 0);
  await waitFor(() => bots.every(b => hasBar(b, 'Ali')) && rows().length === 1, 'Genel duyuru gelmedi');
  const original = ali.bossBars[0];
  veli.chat('/sansspawner announce rare blaze');
  await waitFor(() => veli.bossBars.some(b => H.text(b.title).includes('Veli ›') &&
    b.color === 'pink' && b.health > 0 && b.health < 1), 'Özel çubuk renk değiştirmedi');
  H.cmd('deop Veli');
  const before = original.health;
  H.check('Özel animasyon yalnızca izleyicide', ali.bossBars.length === 1 &&
    veli.bossBars.length === 2 && hasBar(veli, 'Ali') && before < 1 && before > 0);
  const from = H.lines.length;
  if (process.env.ABRUPT === '1') veli._client.socket.destroy();
  else veli.quit();
  if (!await H.waitLine(/Veli left the game/, 5000, from)) throw new Error('Çıkış doğrulanamadı');
  const returned = await H.joinBot('Veli');
  await waitFor(() => hasBar(returned, 'Ali'), 'Genel çubuk yeniden girişte eksik');
  H.check('Eski özel çubuk geri gelmedi', returned.bossBars.length === 1);
  const resumed = returned.bossBars[0];
  const atJoin = resumed.health;
  H.check('Yeniden giriş süreyi başa sarmadı', atJoin > 0 && atJoin <= before,
    before.toFixed(3) + ' → ' + atJoin.toFixed(3));
  await waitFor(() => resumed.health < atJoin, 'Genel çubuk ilerlemedi');
  H.check('İlk oyuncuda çubuk değişmedi', ali.bossBars.length === 1 && ali.bossBars[0] === original);
  H.check('Genel süre iki oyuncuda aynı', Math.abs(original.health - resumed.health) < 0.05);
  await waitFor(() => !ali.bossBars.length || !returned.bossBars.length, 'Süre sonunda çubuk kaldı');
  await H.sleep(300);
  H.check('Duyuru iki ekrandan da kalktı', !ali.bossBars.length && !returned.bossBars.length);
  H.check('Yalnızca bir Blaze işlemi kaydedildi', rows().length === 1 &&
    rows()[0].includes(' | Ali | ') && rows()[0].includes(' | BLAZE | cost=25000.00 | ') &&
    / (SUCCESS|FAIL_DESTROY)$/.test(rows()[0]));
  H.check('Yeniden giriş ek ücret oluşturmadı', await balance(ali) === 75000 && await balance(returned) === 100000);
  ali.quit();
  returned.quit();
  await H.stopServer();
  process.exit(H.summary() ? 1 : 0);
})().catch(async e => { console.error(e); await H.stopServer(); process.exit(2); });
