// Yerel ve boş bir Paper dünyasında, varsayılan bedel ve şanslarla çalışır.
const fs = require('fs');
const path = require('path');
const H = require('./harness');
const { simplify } = require('prismarine-nbt');
const assert = require('node:assert/strict');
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

async function preview(bot, kind) {
  const count = bot.created.length;
  bot.chat('/sansspawner announce ' + kind + ' blaze');
  await waitFor(() => bot.created.length > count, 'Önizleme çubuğu gelmedi');
  await H.sleep(150);
  H.check(bot.username + ' için ' + kind + ' önizlemesi açıldı', hasBar(bot, bot.username));
}

// Önizlemenin ses ve başlık paketleri diğer oyunculara gitmemeli.
async function checkEffects(viewer, observers, locale) {
  viewer.setSettings({ locale });
  const events = [];
  const listeners = [viewer, ...observers].map(bot => {
    const capture = (packet, meta) => {
      if (meta.name.startsWith('set_title_') ||
          (meta.name.endsWith('sound_effect') && packet.soundCategory === 'master')) {
        events.push({ bot, name: meta.name, packet });
      }
    };
    bot._client.on('packet', capture);
    return () => bot._client.off('packet', capture);
  });
  try {
    const pling = ['block.note_block.pling', 0.7, 1];
    const sounds = {
      win: [pling],
      rare: [pling, ['block.amethyst_block.chime', 1, 1.2]],
      fail: [['block.note_block.bass', 0.6, 0.8]]
    };
    for (const [kind, expected] of Object.entries(sounds)) {
      events.length = 0;
      const label = locale + ' ' + kind;
      viewer.chat('/sansspawner announce ' + kind + ' zombie_villager');
      await waitFor(() => events.some(e => e.bot === viewer && e.name === 'set_title_text'),
        label + ' başlık gelmedi');
      await H.sleep(250);
      H.check(label + ' diğer oyunculara ses ve başlık gitmedi', events.every(e => e.bot === viewer));
      const audio = events.filter(e => e.name.endsWith('sound_effect'));
      H.check(label + ' özel duyuru sesleri', audio.length === expected.length &&
        expected.every(([name, volume, pitch]) => audio.some(({ packet: p }) =>
          // Mineflayer 26.1 kayıt tablosunda sesler 1, çözümlenmiş pakette 0 ile başlar.
          p.entityId === viewer.entity.id && p.sound.soundId + 1 === viewer.registry.soundsByName[name].id &&
          Math.abs(p.volume - volume) < 0.001 && Math.abs(p.pitch - pitch) < 0.001)));
      const subs = events.filter(e => e.name === 'set_title_subtitle');
      const translated = c => c.translate === 'entity.minecraft.zombie_villager' || c.extra?.some(translated);
      H.check(label + ' alt başlıkta istemci çevirisi korundu', subs.length === 1 &&
        translated(simplify(subs[0].packet.text)));
    }
  } finally {
    for (const remove of listeners) remove();
  }
}

async function reload() {
  if (!await H.cmdWait('sansspawner reload', /yenilendi/, 15000)) throw new Error('Yenileme başarısız');
  await H.sleep(300);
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
  for (const bot of bots) {
    bot.resultParticles = [];
    bot._client.on('world_particles', p => {
      if (p.x === pos.x + 0.5 && p.y === pos.y + 0.5 && p.z === pos.z + 0.5) {
        bot.resultParticles.push([p.particle.type, p.amount]);
      }
    });
    bot.created = [];
    bot.on('bossBarCreated', bar => bot.created.push(bar.entityUUID));
  }
  if (!await H.cmdWait('lp user Veli permission set sansspawner.admin true',
      /Set sansspawner\.admin to true for veli/i, 10000)) throw new Error('Önizleme izni verilemedi');

  // Varsayılan Blaze bedeliyle hem kazanma hem kaybetme sunucuya duyurulur.
  await spawn(bots, pos);
  await open(ali, pos);
  await ali.clickWindow(31, 0, 0);
  await waitFor(() => bots.every(b => hasBar(b, 'Ali')) && rows().length === 1, 'Genel duyuru gelmedi');
  const started = Date.now(), original = ali.bossBars[0].entityUUID;
  H.check('Tek ücretli Blaze denemesi', rows()[0].includes(' | BLAZE | cost=25000.00 | ') &&
    / (SUCCESS|FAIL_DESTROY)$/.test(rows()[0]) && await balance(ali) === 75000);
  await preview(veli, 'rare');
  H.check('İlk önizlemede iki çubuk', veli.bossBars.length === 2 && hasBar(veli, 'Ali'));
  await preview(veli, 'fail');
  await preview(veli, 'win');
  if (Date.now() - started > 4500) throw new Error('Önizlemeler çubuk süresine yetişmedi');
  H.check('Diğer oyuncunun genel çubuğu erken kalkmadı', ali.bossBars.length === 1 &&
    ali.bossBars[0].entityUUID === original && ali.created.length === 1);
  H.check('Yönetici ekranında yalnızca son iki önizleme', veli.bossBars.length === 2 &&
    veli.bossBars.every(b => veli.created.slice(-2).includes(b.entityUUID)));
  const can = await H.joinBot('Can');
  await H.sleep(250);
  if (Date.now() - started > 6000) throw new Error('Üçüncü bot geç bağlandı');
  H.check('Sonradan girene yalnız genel duyuru gösterildi', can.bossBars.length === 1 && hasBar(can, 'Ali'));
  await waitFor(() => [ali, veli, can].every(b => b.bossBars.length === 0), 'Süre sonunda çubuk kaldı');
  H.check('Önizlemeler ödeme başlatmadı', rows().length === 1 && await balance(ali) === 75000 &&
    await balance(veli) === 100000);

  // İki yönetici aynı anda önizleme yaptığında diğerinin çubuğu kaybolmamalı.
  if (!await H.cmdWait('lp user Ali permission set sansspawner.admin true',
      /Set sansspawner\.admin to true for ali/i, 10000)) throw new Error('İkinci önizleme izni verilemedi');
  await preview(ali, 'rare');
  await preview(veli, 'win');
  await preview(veli, 'fail');
  H.check('İki yöneticinin özel çubukları birbirinden bağımsız', ali.bossBars.length === 1 &&
    hasBar(ali, 'Ali') && veli.bossBars.length === 2 && can.bossBars.length === 0);
  await reload();
  H.check('Yenileme tüm çubukları kaldırdı', [ali, veli, can].every(b => b.bossBars.length === 0));
  // Genel sınır ve en eski çubuğun kaldırılması önizlemelerden etkilenmemeli.
  const start = Date.now();
  for (let i = 0; i < 3; i++) {
    const count = ali.created.length;
    await waitFor(() => ali.blockAt(pos)?.name === 'air', 'Önceki blok kaldırılmadı');
    await spawn(bots, pos);
    await open(ali, pos);
    await ali.clickWindow(31, 0, 0);
    await waitFor(() => ali.created.length > count && rows().length === i + 2, 'Genel duyuru eksik');
    if (i === 1) await preview(veli, 'rare');
  }
  await H.sleep(300);
  if (Date.now() - start > 6000) throw new Error('Denemeler çubuk süresine yetişmedi');
  H.check('Yalnızca son iki genel duyuru kaldı', ali.bossBars.length === 2 &&
    ali.bossBars.every(b => ali.created.slice(-2).includes(b.entityUUID)) && can.bossBars.length === 2);
  H.check('Yönetici son önizlemeyi ve yeni genel çubuğu görüyor', veli.bossBars.length === 2 &&
    hasBar(veli, 'Veli') && hasBar(veli, 'Ali'));
  H.check('Dört deneme için doğru bakiye', rows().length === 4 && await balance(ali) === 0 &&
    await balance(veli) === 100000);
  await reload();
  H.check('Genel ve özel çubuklar birlikte temizlendi', [ali, veli, can].every(b => b.bossBars.length === 0));
  await checkEffects(ali, [veli, can], 'tr_tr');
  await checkEffects(veli, [ali, can], 'en_us');
  H.check('Ses ve başlık önizlemelerinde işlem yok', rows().length === 4 &&
    await balance(ali) === 0 && await balance(veli) === 100000);
  // Rastgele sonucu değiştirmeden, blok merkezindeki efektleri işlem sırasıyla karşılaştır.
  const expected = rows().flatMap(row => {
    if (row.endsWith(' | SUCCESS')) return [['totem_of_undying', 60], ['happy_villager', 25]];
    if (row.endsWith(' | FAIL_DESTROY')) return [['large_smoke', 30], ['dust', 40]];
    throw new Error('Beklenmeyen Blaze sonucu');
  });
  for (const bot of bots) {
    assert.deepEqual(bot.resultParticles, expected, bot.username + ' sonuç parçacıkları');
  }
  for (const bot of [ali, veli, can]) bot.quit();
  await H.stopServer();
  process.exit(H.summary() ? 1 : 0);
})().catch(async e => { console.error(e); await H.stopServer(); process.exit(2); });
