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

async function spawn(bots, at) {
  H.cmd('minecraft:setblock ' + at.toArray().join(' ') + ' minecraft:spawner{SpawnData:{entity:{id:"minecraft:zombie"}}}');
  await waitFor(() => bots.every(b => b.blockAt(at)?.name === 'spawner'), 'Spawner görünmüyor');
}

async function interact(bot, at) {
  bot.setQuickBarSlot(8);
  bot.setControlState('sneak', true);
  try {
    await H.sleep(350);
    await bot.lookAt(at.offset(0.5, 0.5, 0.5), true);
    await bot.activateBlock(bot.blockAt(at));
  } finally {
    bot.setControlState('sneak', false);
  }
}

const bell = ['block.bell.use', 0.7, 1];
const click = ['ui.button.click', 0.6, 1];
const pling = ['block.note_block.pling', 0.7, 1];
const results = {
  SUCCESS: {
    title: 'şᴀɴs ʏᴀᴠᴇʀ ɢɪᴛᴛɪ', subtitle: 'Zombi Spawnerı artık sizin.',
    sounds: [['entity.player.levelup', 1, 1], ['item.totem.use', 0.5, 1.1], pling],
    observerSounds: [pling], particles: [['totem_of_undying', 60], ['happy_villager', 25]]
  },
  // Zombi bedeli, kayıp duyurusu eşiğinin altında.
  FAIL_DESTROY: {
    title: 'şᴀɴs ɢüʟᴍᴇᴅɪ', subtitle: 'Zombi Spawnerı parçalandı.',
    sounds: [['block.anvil.destroy', 0.8, 1], ['block.glass.break', 0.8, 0.8]],
    particles: [['large_smoke', 30], ['dust', 40]]
  }
};

function listen(bot) {
  const audio = [], particles = [], titles = [], subtitles = [];
  bot._client.on('packet', (p, meta) => {
    if (meta.name.endsWith('sound_effect') && p.soundCategory === 'master') audio.push(p);
    if (meta.name === 'set_title_text') titles.push(H.text(simplify(p.text)));
    if (meta.name === 'set_title_subtitle') subtitles.push(H.text(simplify(p.text)));
    if (meta.name === 'world_particles' && p.x === pos.x + 0.5 && p.y === pos.y + 0.5 && p.z === pos.z + 0.5) {
      particles.push([p.particle.type, p.amount]);
    }
  });
  return (label, sounds, effects, result) => {
    // Mineflayer 26.1 ses kayıtları 1, paketteki kimlikler 0 ile başlar.
    const matches = audio.length === sounds.length && sounds.every(([name, volume, pitch], i) => {
      const p = audio[i];
      return p.entityId === bot.entity.id && p.sound.soundId + 1 === bot.registry.soundsByName[name].id &&
        Math.abs(p.volume - volume) < 0.001 && Math.abs(p.pitch - pitch) < 0.001;
    });
    H.check(label + ' ses sırası, hedefi, seviyesi ve perdesi', matches,
      matches ? '' : JSON.stringify(audio.map(p => [p.sound, p.volume, p.pitch, p.entityId])));
    H.check(label + ' parçacık türleri ve sayıları', JSON.stringify(particles) === JSON.stringify(effects),
      JSON.stringify(particles));
    const correct = result
      ? titles.length === 1 && titles[0] === result.title && subtitles.length === 1 && subtitles[0] === result.subtitle
      : !titles.length && !subtitles.length;
    H.check(label + ' kişisel başlık ve alt başlık', correct, JSON.stringify([titles, subtitles]));
    audio.length = particles.length = titles.length = subtitles.length = 0;
  };
}

// Dinlenme, teklif süresinden kısa olsun. Reddedilen teklif silinmezse
// dinlenme biter bitmez ilk tıkta yanlışlıkla ödeme yapılabilir.
async function checkTwice(bots, file, original, verify) {
  const [ali, veli] = bots;
  const config = original.replace('confirm-mode: "GUI"', 'confirm-mode: "CLICK_TWICE"')
    .replace('confirm-seconds: 5', 'confirm-seconds: 12')
    .replace('fail-mode: "DESTROY"', 'fail-mode: "COOLDOWN"')
    .replace('cooldown-seconds: 1800', 'cooldown-seconds: 4');
  fs.writeFileSync(file, config);
  if (!await H.cmdWait('sansspawner reload', /yenilendi/, 15000)) throw new Error('Yenileme başarısız');
  H.cmd('eco set Ali 100000');
  const prompt = /\[AB\].*Zombi Spawnerı.*12 sn içinde yine Shift/;
  const waiting = /Spawner dinleniyor, [1-4] sn bekleyin\. \(⌛\)/;
  const offer = ['block.note_block.pling', 0.8, 1.2];
  const bass = ['block.note_block.bass', 1, 0.8];

  async function expectPrivate(bot, label, blocked = false) {
    const from = new Map(bots.map(b => [b, b.chatLog.length]));
    const count = rows().length, money = await balance(bot), inventory = items(bot);
    await interact(bot, pos);
    const expected = blocked ? waiting : prompt;
    await waitFor(() => bot.chatLog.slice(from.get(bot)).some(s => expected.test(s)) ||
      rows().length !== count, label + ' yanıt yok');
    const sounds = [blocked ? bass : offer];
    await verify(label, bot === ali ? { sounds } : { sounds: [], observerSounds: sounds });
    for (const b of bots) {
      const messages = b.chatLog.slice(from.get(b)).filter(s => prompt.test(s) || waiting.test(s));
      H.check(label + ' ' + b.username + ' özel bildirim', !b.currentWindow &&
        (bot === b ? messages.length === 1 && expected.test(messages[0]) : !messages.length), messages.join(' '));
    }
    H.check(label + ' işlem, ücret ve ödül yok', rows().length === count && await balance(bot) === money &&
      items(bot) === inventory && bot.blockAt(pos).name === 'spawner');
  }

  await expectPrivate(ali, 'İlk teklif');
  await H.sleep(12100);
  const start = rows().length, inventory = items(ali);
  for (let n = 0; n < 20; n++) {
    if (n) await spawn(bots, pos);
    await expectPrivate(ali, n ? 'Yeni blok' : 'Süresi dolan teklif yenilendi');
    const offeredAt = performance.now();
    await expectPrivate(veli, 'İkinci oyuncunun teklifi');
    await interact(ali, pos);
    const row = await waitFor(() => rows()[start + n], 'Çift tık işlem kaydı yok');
    const lost = row.endsWith(' | FAIL_COOLDOWN');
    if (!lost && !row.endsWith(' | SUCCESS')) throw new Error('Beklenmeyen işlem ' + row);
    await verify(lost ? 'Dinlenme başladı' : 'Çift tık kazanımı', lost
      ? { ...results.FAIL_DESTROY, subtitle: 'Zombi Spawnerı dinleniyor.' } : results.SUCCESS);
    H.check('Çift tıkta yalnız Ali ödedi, blok ve ödül doğru', rows().length === start + n + 1 &&
      row.includes(' | Ali | ') && row.includes(' | ZOMBIE | cost=5000.00 | ') &&
      await balance(ali) === 100000 - (n + 1) * 5000 && items(ali) === inventory + n + Number(!lost) &&
      bots.every(b => b.blockAt(pos).name === (lost ? 'spawner' : 'air')));
    if (!lost) continue;

    await expectPrivate(veli, 'Dinlenme sırasında ikinci tık', true);
    await H.sleep(4100);
    await expectPrivate(veli, 'Dinlenme sonrası yeniden onay');
    H.check('Eski teklif süresi dolmadan yeni teklif geldi, Veli ödeme yapmadı',
      performance.now() - offeredAt < 12000 && await balance(veli) === 100000 && !items(veli));
    return;
  }
  throw new Error('Kapsam eksik, 20 denemede dinlenme başlamadı');
}

(async () => {
  const props = fs.readFileSync(path.join(srv, 'server.properties'), 'utf8');
  if (!/^server-ip=127\.0\.0\.1$/m.test(props) || !/^server-port=25599$/m.test(props) ||
      !/^level-name=world$/m.test(props) ||
      fs.existsSync(path.join(srv, 'world')) || fs.existsSync(dir)) throw new Error('Temiz yerel sunucu gerekli');
  await H.startServer();
  const file = path.join(dir, 'config.yml');
  const original = fs.readFileSync(file, 'utf8');
  const ali = await H.joinBot('Ali'), veli = await H.joinBot('Veli');
  const bots = [ali, veli];
  try {
    for (const bot of bots) {
      H.cmd('deop ' + bot.username);
      H.cmd('minecraft:gamemode survival ' + bot.username);
      H.cmd('minecraft:tp ' + bot.username + (bot === ali ? ' 0.5' : ' 1.5') + ' -60 0.5 0 0');
    }
    H.cmd('eco set Ali 4999');
    H.cmd('eco set Veli 100000');
    await spawn(bots, pos);
    const actor = listen(ali), observer = listen(veli);
    async function verify(label, { sounds, observerSounds = [], particles = [], title, subtitle }) {
      await H.sleep(300);
      actor(label + ' Ali', sounds, particles, title && { title, subtitle });
      observer(label + ' Veli', observerSounds, particles);
    }
    async function select(slot, muted = false) {
      await interact(ali, pos);
      await waitFor(() => ali.currentWindow?.inventoryStart === 45 && ali.currentWindow.slots[31],
        'Onay menüsü açılmadı');
      await verify(muted ? 'Sessiz açılış' : 'Açılış', { sounds: muted ? [] : [bell] });
      await ali.clickWindow(slot, 0, 0);
      await waitFor(() => !ali.currentWindow, 'Menü kapanmadı');
    }

    await select(40);
    await verify('Vazgeç', { sounds: [click] });
    H.check('İptal işlemsiz', !rows().length && await balance(ali) === 4999);
    await select(31);
    await waitFor(() => rows().length, 'Ret kaydı yok');
    await verify('Yetersiz bakiye', { sounds: [['entity.villager.no', 1, 1]] });
    H.check('Ret kaydı tek, ücret ve ödül yok', rows().length === 1 && rows()[0].endsWith(' | NO_MONEY') &&
      await balance(ali) === 4999 && !items(ali) && ali.blockAt(pos).name === 'spawner');

    // Oranları değiştirmeden iki sonucu da gözlemle. Eksik kapsamı başarı sayma.
    H.cmd('eco set Ali 100000');
    const seen = new Set();
    let wins = 0;
    for (let n = 1; n <= 20 && seen.size < 2; n++) {
      if (n > 1) await spawn(bots, pos);
      await select(31);
      const row = await waitFor(() => rows()[n], 'Deneme kaydı yok');
      const outcome = row.split(' | ').at(-1);
      const expected = results[outcome];
      if (!expected) throw new Error('Beklenmeyen işlem ' + row);
      await verify(outcome, expected);
      if (outcome === 'SUCCESS') wins++;
      seen.add(outcome);
      H.check(outcome + ' tek ücret, doğru ödül ve kaldırılan blok',
        rows().length === n + 1 && row.includes(' | ZOMBIE | cost=5000.00 | ') &&
        await balance(ali) === 100000 - n * 5000 && items(ali) === wins &&
        bots.every(b => b.blockAt(pos).name === 'air'));
    }
    if (seen.size < 2) throw new Error('Kapsam eksik, yalnızca ' + [...seen].join(', '));

    const before = rows().length, money = await balance(ali);
    const muted = original.replace(/^(  menu-(?:open|close):) "[^"]+"/gm, '$1 ""');
    fs.writeFileSync(file, muted);
    if (!await H.cmdWait('sansspawner reload', /yenilendi/, 15000)) throw new Error('Yenileme başarısız');
    await spawn(bots, pos);
    await select(40, true);
    await verify('Sessiz vazgeç', { sounds: [] });
    H.check('Sessiz iptal ve gözlemci işlemsiz', rows().length === before && await balance(ali) === money &&
      items(ali) === wins && await balance(veli) === 100000 && !items(veli) && ali.blockAt(pos).name === 'spawner');
    await checkTwice(bots, file, original, verify);
  } finally {
    fs.writeFileSync(file, original);
    for (const bot of bots) bot.quit();
  }
  await H.sleep(500);
  await H.stopServer();
  process.exit(H.summary() ? 1 : 0);
})().catch(async e => { console.error(e); await H.stopServer(); process.exit(2); });
