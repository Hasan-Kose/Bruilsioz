// Şans Spawner oyun içi senaryo testleri (mineflayer botlarıyla).
const fs = require('fs');
const path = require('path');
const H = require('./harness');
const { Vec3 } = H;

const CFG = path.join(process.env.SRV, 'plugins/SansSpawner/config.yml');
const SPW = path.join(process.env.SRV, 'plugins/SansSpawner/spawners.yml');
// Menü yuvaları (45 yuvalık düzen)
const CONFIRM = 31, CANCEL = 40;
const menuLore = w => w ? w.slots.slice(0, 45).filter(Boolean).map(loreOf).join(' | ') : '';
const AUDIT = path.join(process.env.SRV, 'plugins/SansSpawner/logs/spawner-transactions.log');

const { text } = H;
const nameOf = it => it ? text(it.customName) || it.name : null;
const loreOf = it => { try { return (it.customLore || []).map(text).join(' | '); } catch { return ''; } };

let cfgBase, spwBase;
async function cfg(edits) {
  let c = cfgBase, sp = spwBase;
  for (const [re, val] of edits) { c = c.replace(re, val); sp = sp.replace(re, val); }
  fs.writeFileSync(CFG, c);
  fs.writeFileSync(SPW, sp);
  await H.cmdWait('sansspawner reload', /yenilendi/);
}
const zombieChance = v => [/(ZOMBIE:\n(?:.*\n)*?\s+chance: )[\d.]+/, `$1${v}`];
const maxChance = v => [/max-total-chance: [\d.]+/, `max-total-chance: ${v}`];
const zombieCost = v => [/(ZOMBIE:\n(?:.*\n)*?\s+cost: )[\d.]+/, `$1${v}`];
const failMode = v => [/fail-mode: "\w+"/, `fail-mode: "${v}"`];
const confirmMode = v => [/confirm-mode: "\w+"/, `confirm-mode: "${v}"`];

function spawnerAt(x, y, z, mob = 'zombie') {
  H.cmd(`setblock ${x} ${y} ${z} minecraft:air`);
  H.cmd(`setblock ${x} ${y} ${z} minecraft:spawner{SpawnData:{entity:{id:"minecraft:${mob}"}}}`);
}

async function balance(name) {
  const l = await H.cmdWait(`balance ${name}`, /\$[\d,.]+/);
  const m = l && l.match(/\$([\d,.]+)/);
  return m ? Number(m[1].replace(/,/g, '')) : NaN;
}

async function blockName(bot, p) { await H.sleep(300); const b = bot.blockAt(p); return b ? b.name : null; }

async function openMenu(bot, p, sneak = true) {
  bot.setControlState('sneak', sneak);
  await H.sleep(300);
  const win = new Promise(r => { const f = w => r(w); bot.once('windowOpen', f); setTimeout(() => { bot.removeListener('windowOpen', f); r(null); }, 2500); });
  await bot.lookAt(p.offset(0.5, 0.5, 0.5), true);
  await bot.activateBlock(bot.blockAt(p)).catch(() => {});
  const w = await win;
  bot.setControlState('sneak', false);
  return w;
}

async function confirm(bot, w) {
  const from = bot.chatLog.length;
  await bot.clickWindow(CONFIRM, 0, 0).catch(() => {});
  await H.sleep(800);
  return bot.chatLog.slice(from).join(' || ');
}

function countSpawners(bot) {
  return bot.inventory.items().filter(i => i.name === 'spawner').reduce((a, i) => a + i.count, 0);
}

function auditTail() { try { return fs.readFileSync(AUDIT, 'utf8').trim().split('\n').pop(); } catch { return ''; } }

(async () => {
  await H.startServer();
  cfgBase = fs.readFileSync(CFG, 'utf8');
  spwBase = fs.readFileSync(SPW, 'utf8');
  H.cmd('gamerule doMobSpawning false'); H.cmd('gamerule spawnerBlocksWork false'); H.cmd('time set day');
  H.cmd('fill -10 -60 -10 10 -55 10 minecraft:air');
  const ali = await H.joinBot('Ali');
  await H.sleep(1000);
  H.cmd('gamemode survival Ali'); H.cmd('deop Ali');
  H.cmd('tp Ali 0.5 -60 0.5 0 0');
  H.cmd('eco set Ali 100000');
  await H.sleep(1000);

  // ── 1) Başarılı deneme ─────────────────────────────
  await cfg([zombieChance(100), maxChance(100)]);
  let p = new Vec3(0, -60, 2); spawnerAt(0, -60, 2);
  await H.sleep(500);
  // Shift'siz sağ tık: menü yok, aksiyon çubuğunda ipucu
  let fromHint = ali.chatLog.length;
  const wHint = await openMenu(ali, p, false);
  H.check('Shift\'siz sağ tık menü açmıyor', !wHint);
  const hint = await H.waitChat(ali, /\[AB\].*Denemek için Shift \+ sağ tıklayın\./, 1500, fromHint);
  H.check('Shift\'siz sağ tıkta ipucu', hint, hint);
  await H.sleep(3100);
  let w = await openMenu(ali, p);
  H.check('menü açılıyor', !!w);
  H.check('menü başlığı tür adını taşıyor', w && /Zombi Spawnerı/.test(text(w.title)), w && text(w.title));
  const infoLore = menuLore(w);
  H.check('bilgi: bedel 5.000 ⛃ akçe', /Bir deneme 5\.000 ⛃ akçe tutar\./.test(infoLore), infoLore);
  H.check('bilgi: İpeksi Dokunuş ipucu', /ᴅᴜʀᴜᴍ › Kullanırsanız şansa \+%10 eklenir\./.test(infoLore));
  H.check('bilgi: rütbe bonusu yok', /Rütbeniz ek şans vermiyor\./.test(infoLore));
  H.check('bilgi: toplam şans %100', /Bu denemede kazanma payı %100\./.test(infoLore));
  H.check('onay düğmesi', w && /şᴀɴsıɴı ᴅᴇɴᴇ/.test(nameOf(w.slots[CONFIRM])), w && nameOf(w.slots[CONFIRM]));
  H.check('vazgeç düğmesi alt ortada', w && /ᴠᴀᴢɢᴇç/.test(nameOf(w.slots[CANCEL])));
  // Çerçeveli kart: ortalı ad, üstü çizili renkli çizgi, ortalı bölüm başlığı, ortalı giriş
  const cf = w && w.slots[CONFIRM];
  const cfLore = cf ? (cf.customLore || []).map(text) : [];
  H.check('kart: ad ortalı ve ❖ çerçeveli', cf && /^ {3,}❖ şᴀɴsıɴı ᴅᴇɴᴇ ❖$/.test(nameOf(cf)), cf && JSON.stringify(nameOf(cf)));
  H.check('kart: üstte ve altta çizgi', cf && /strikethrough/.test(JSON.stringify(cf.customLore[0])) &&
    /strikethrough/.test(JSON.stringify(cf.customLore[cfLore.length - 1])) && /^ +$/.test(cfLore[0]), JSON.stringify(cfLore[0]));
  H.check('kart: ortalı bölüm başlığı', cfLore.some(l => /^ *\s+ ❖ ᴅᴇɴᴇᴍᴇ ❖ \s+$/.test(l)), JSON.stringify(cfLore));
  H.check('kart: giriş ortalı', cfLore.some(l => /^ {2,}Onayladığınızda bedel hemen ödenir\.$/.test(l)));
  H.check('kart: tıklama satırı', cfLore.some(l => /^ +➥ Şansınızı denemek için sol tıklayın\.$/.test(l)));
  H.check('45 yuvalık menü', w && w.slots.length >= 45 && w.inventoryStart === 45, w && w.inventoryStart);
  let out = await confirm(ali, w);
  H.check('başarı mesajı', /yaver gitti/.test(out), out);
  // İkinci satır önek genişliğinde (82 px ≈ 20 boşluk) içeri alınır
  H.check('ikinci satır önek kadar içeride', /\(✔\)\n {21}Bedel 5\.000 ⛃ akçe ödendi\./.test(out), JSON.stringify(out));
  H.check('spawner kaldırıldı', await blockName(ali, p) === 'air');
  H.check('envantere 1 spawner geldi', countSpawners(ali) === 1, countSpawners(ali));
  const sp = ali.inventory.items().find(i => i.name === 'spawner');
  H.check('eşya adı Zombi Spawnerı', sp && /Zombi Spawnerı/.test(nameOf(sp)), sp && nameOf(sp));
  H.check('eşya açıklaması üslupta', sp && /ᴛüʀ › Bu spawner .*çağırır\./.test(loreOf(sp)), sp && loreOf(sp));
  H.check('bakiye 95.000', await balance('Ali') === 95000);
  H.check('işlem kaydı SUCCESS', /\| ZOMBIE \| cost=5000\.00 .*\| SUCCESS$/.test(auditTail()), auditTail());

  // ── 2) Spawner'ı yere koyma: player_placed + tür ─────
  const placeAt = new Vec3(3, -60, 0);
  H.cmd('setblock 3 -61 0 minecraft:stone');
  await H.sleep(300);
  await ali.equip(sp, 'hand');
  await ali.lookAt(placeAt.offset(0.5, 0, 0.5), true);
  await ali.placeBlock(ali.blockAt(new Vec3(3, -61, 0)), new Vec3(0, 1, 0)).catch(e => console.log('place:', e.message));
  await H.sleep(500);
  H.check('spawner yere kondu', await blockName(ali, placeAt) === 'spawner');
  let nbt = await H.cmdWait('data get block 3 -60 0', /has the following block data/);
  H.check('blokta player_placed etiketi', nbt && /sansspawner:player_placed/.test(nbt), nbt && nbt.slice(0, 300));
  H.check('blokta owner etiketi', nbt && /sansspawner:owner/.test(nbt));
  H.check('yerleşen spawner zombi', nbt && /minecraft:zombie/.test(nbt));

  // ── 3) Oyuncu spawner'ında menü açılmaz ─────────────
  w = await openMenu(ali, placeAt);
  H.check('oyuncu spawnerında menü açılmıyor', !w);
  if (w) ali.closeWindow(w);

  // ── 4) İpeksi Dokunuş ile geri alma ──────────────────
  console.log('give:', await H.cmdWait('minecraft:give Ali minecraft:diamond_pickaxe[enchantments={silk_touch:1}]', /Gave|Unknown|Malformed|Expected|error/i));
  await H.sleep(800);
  const pick = ali.inventory.items().find(i => i.name === 'diamond_pickaxe');
  await ali.equip(pick, 'hand');
  let from = ali.chatLog.length;
  await ali.dig(ali.blockAt(placeAt)).catch(e => console.log('dig:', e.message));
  await H.sleep(1000);
  H.cmd('tp Ali 3.5 -60 0.5'); await H.sleep(1500); H.cmd('tp Ali 0.5 -60 0.5 0 0'); await H.sleep(500);
  H.check('oyuncu spawnerı kırıldı', await blockName(ali, placeAt) === 'air');
  H.check('geri alma mesajı', await H.waitChat(ali, /geri alındı/, 1500, from));
  H.check('spawner eşyası geri geldi', countSpawners(ali) === 1, countSpawners(ali));

  // ── 5) Kazmayla doğal spawner kırma: iptal + menü ────
  p = new Vec3(-2, -60, 2); spawnerAt(-2, -60, 2);
  await H.sleep(500);
  const winP = new Promise(r => { ali.once('windowOpen', r); setTimeout(() => r(null), 6000); });
  await ali.lookAt(p.offset(0.5, 0.5, 0.5), true);
  ali.dig(ali.blockAt(p)).catch(() => {});
  w = await winP;
  ali.stopDigging?.();
  H.check('doğal spawner kırılamadı', await blockName(ali, p) === 'spawner');
  H.check('kırma denemesi menüyü açtı', !!w);
  H.check('menüde İpeksi Dokunuş bonusu +%10', w && /Kazmanız şansa \+%10 ekliyor/.test(menuLore(w)), menuLore(w));
  if (w) { await ali.clickWindow(CANCEL, 0, 0).catch(() => {}); await H.sleep(500); }
  H.check('Vazgeç sonrası blok yerinde', await blockName(ali, p) === 'spawner');
  H.check('Vazgeç parayı düşürmedi', await balance('Ali') === 95000);

  // ── 6) Başarısız: DESTROY ───────────────────────────
  await cfg([zombieChance(0), maxChance(100), failMode('DESTROY')]);
  ali.setQuickBarSlot(8);
  w = await openMenu(ali, p);
  out = w ? await confirm(ali, w) : '';
  H.check('DESTROY: parçalandı mesajı', /parçalandı/.test(out), out);
  H.check('DESTROY: blok yok', await blockName(ali, p) === 'air');
  H.check('DESTROY: para düştü (90.000)', await balance('Ali') === 90000);
  H.check('DESTROY: kayıt', /FAIL_DESTROY$/.test(auditTail()), auditTail());

  // ── 7) Başarısız: COOLDOWN ──────────────────────────
  await cfg([zombieChance(0), maxChance(100), failMode('COOLDOWN')]);
  p = new Vec3(2, -60, 2); spawnerAt(2, -60, 2);
  await H.sleep(500);
  w = await openMenu(ali, p);
  out = w ? await confirm(ali, w) : '';
  H.check('COOLDOWN: mesaj', /dinlenmeye geçti/.test(out), out);
  H.check('COOLDOWN: blok yerinde', await blockName(ali, p) === 'spawner');
  from = ali.chatLog.length;
  w = await openMenu(ali, p);
  H.check('COOLDOWN: ikinci denemede menü yok', !w);
  H.check('COOLDOWN: dinleniyor mesajı', await H.waitChat(ali, /dinleniyor/, 1500, from));
  if (w) ali.closeWindow(w);
  // Bekleme süresinde de kırılamamalı
  H.cmd('setblock 2 -60 2 minecraft:air'); await H.sleep(200);

  // ── 8) Yetersiz bakiye ──────────────────────────────
  await cfg([zombieChance(100), maxChance(100)]);
  H.cmd('eco set Ali 100');
  p = new Vec3(0, -60, 2); spawnerAt(0, -60, 2);
  await H.sleep(500);
  w = await openMenu(ali, p);
  out = w ? await confirm(ali, w) : '';
  H.check('yetersiz bakiye mesajı', /Bakiyeniz bu deneme için yetersiz/.test(out) && /eksik 4\.900 ⛃ akçe/.test(out), out);
  H.check('yetersiz bakiyede blok yerinde', await blockName(ali, p) === 'spawner');
  H.check('yetersiz bakiyede para aynı', await balance('Ali') === 100);
  H.cmd('eco set Ali 100000');

  // ── 8b) Menü açıkken bedel artarsa ödeme alınmaz ─────
  await H.sleep(300);
  w = await openMenu(ali, p);
  await cfg([zombieChance(100), maxChance(100), zombieCost(9000)]);
  out = w ? await confirm(ali, w) : '';
  H.check('bedel artınca: koşullar değişti mesajı', /Bedel ya da şans değişti/.test(out), out);
  H.check('bedel artınca: para aynı', await balance('Ali') === 100000);
  H.check('bedel artınca: blok yerinde', await blockName(ali, p) === 'spawner');

  // ── 8c) Menüde gösterilen kayıp koşulları ağırlaşırsa yeniden onay gerekir ──
  const cooldown = seconds => [/cooldown-seconds: \d+/, `cooldown-seconds: ${seconds}`];
  // Eski messages.yml dosyasında yeni uyarı yoksa metin JAR içinden gelmeli.
  const msgFile = path.join(process.env.SRV, 'plugins/SansSpawner/messages.yml');
  const messages = fs.readFileSync(msgFile, 'utf8');
  try {
    fs.writeFileSync(msgFile, messages.replace(/^failure-terms-changed:.*$/m, ''));
    for (const [label, changes] of [
      ['dinlenme yerine parçalanma', [failMode('DESTROY')]],
      ['daha uzun dinlenme', [failMode('COOLDOWN'), cooldown(120)]],
    ]) {
      await cfg([failMode('COOLDOWN'), cooldown(60)]);
      spawnerAt(0, -60, 2);
      await H.sleep(500);
      const before = await balance('Ali'), items = countSpawners(ali), last = auditTail();
      w = await openMenu(ali, p);
      H.check(label + ' öncesi menüde dinlenme gösterildi', /boyunca dinlenir/.test(menuLore(w)));
      await cfg(changes);
      out = w ? await confirm(ali, w) : '';
      H.check(label + ' için yeniden onay istendi', /Başarısızlık koşulları değişti/.test(out), out);
      H.check(label + ' için para çekilmedi', await balance('Ali') === before);
      H.check(label + ' için blok ve eşya sayısı korundu',
        await blockName(ali, p) === 'spawner' && countSpawners(ali) === items);
      H.check(label + ' için işlem kaydı oluşmadı', auditTail() === last);
    }
  } finally {
    fs.writeFileSync(msgFile, messages);
  }
  await cfg([zombieChance(100), maxChance(100)]);

  // ── 9) Yaratıcı mod ─────────────────────────────────
  H.cmd('gamemode creative Ali'); await H.sleep(500);
  from = ali.chatLog.length;
  w = await openMenu(ali, p);
  H.check('yaratıcıda menü yok', !w);
  H.check('yaratıcı mesajı', await H.waitChat(ali, /Yaratıcı modda/, 1500, from));
  if (w) ali.closeWindow(w);
  H.cmd('gamemode survival Ali'); await H.sleep(500);

  // ── 10) Spawn yumurtası ─────────────────────────────
  H.cmd('minecraft:give Ali minecraft:blaze_spawn_egg'); await H.sleep(600);
  await ali.equip(ali.inventory.items().find(i => i.name === 'blaze_spawn_egg'), 'hand');
  from = ali.chatLog.length;
  await ali.lookAt(p.offset(0.5, 0.5, 0.5), true);
  await ali.activateBlock(ali.blockAt(p)).catch(() => {});
  await H.sleep(600);
  nbt = await H.cmdWait('data get block 0 -60 2', /has the following block data/);
  H.check('yumurta engellendi mesajı', await H.waitChat(ali, /yumurtayla değiştirilemez/, 1000, from));
  H.check('spawner türü değişmedi', nbt && /minecraft:zombie/.test(nbt) && !/blaze/.test(nbt));

  // ── 11) Desteklenmeyen tür ──────────────────────────
  ali.setQuickBarSlot(6); await H.sleep(200);
  spawnerAt(-2, -60, 2, 'iron_golem'); await H.sleep(500);
  from = ali.chatLog.length;
  w = await openMenu(ali, new Vec3(-2, -60, 2));
  H.check('desteklenmeyen türde menü yok', !w);
  H.check('desteklenmeyen tür mesajı', await H.waitChat(ali, /Iron Golem türü şansla alınamaz\./, 1500, from), ali.chatLog.slice(from).join(' || '));
  if (w) ali.closeWindow(w);

  // ── 12) Çift tık onayı (CLICK_TWICE) ───────────────
  await cfg([zombieChance(100), maxChance(100), confirmMode('CLICK_TWICE')]);
  ali.setQuickBarSlot(7);
  const before = countSpawners(ali);
  from = ali.chatLog.length;
  w = await openMenu(ali, p);
  H.check('CLICK_TWICE: menü açılmıyor', !w);
  const ab = await H.waitChat(ali, /\[AB\].*içinde yine Shift/, 1500, from);
  H.check('CLICK_TWICE: aksiyon çubuğu', ab, ab || ali.chatLog.slice(from).join(' ~ ').slice(0, 800));
  H.check('CLICK_TWICE: ilk tıkta blok yerinde', await blockName(ali, p) === 'spawner');
  await openMenu(ali, p);
  H.check('CLICK_TWICE: ikinci tıkta alındı', await H.waitChat(ali, /yaver gitti/, 1500, from));
  H.check('CLICK_TWICE: spawner geldi', countSpawners(ali) === before + 1, countSpawners(ali));

  // ── 13) Uzaklaşınca onay reddi ─────────────────────
  await cfg([zombieChance(100), maxChance(100)]);
  spawnerAt(0, -60, 2); await H.sleep(500);
  w = await openMenu(ali, p);
  H.cmd('tp Ali 0.5 -60 20.5'); await H.sleep(800);
  out = w ? await confirm(ali, w) : '(menü yok)';
  H.check('uzaktan onay reddedildi', /çok uzaksınız/.test(out), out);
  H.check('uzaktan onayda blok yerinde', await blockName(ali, p) === 'spawner');
  H.cmd('tp Ali 0.5 -60 0.5 0 0'); await H.sleep(800);

  // ── 14) Aynı anda iki oyuncu ───────────────────────
  const veli = await H.joinBot('Veli');
  await H.sleep(800);
  H.cmd('gamemode survival Veli'); H.cmd('deop Veli'); H.cmd('tp Veli 1.5 -60 0.5 0 0'); H.cmd('eco set Veli 100000');
  H.cmd('eco set Ali 100000'); H.cmd('eco set Veli 100000');
  await H.sleep(1000);
  const wa = await openMenu(ali, p);
  const wv = await openMenu(veli, p);
  H.check('iki oyuncu da menüyü açtı', !!wa && !!wv);
  const fa = ali.chatLog.length, fv = veli.chatLog.length;
  await Promise.all([ali.clickWindow(CONFIRM, 0, 0).catch(() => {}), veli.clickWindow(CONFIRM, 0, 0).catch(() => {})]);
  await H.sleep(1200);
  const both = ali.chatLog.slice(fa).join(' ') + ' ## ' + veli.chatLog.slice(fv).join(' ');
  const wins = (both.match(/yaver gitti/g) || []).length;
  H.check('yalnızca bir oyuncu aldı', wins === 1, both);
  H.check('diğerine "artık yerinde değil"', /artık yerinde değil/.test(both));
  const bA = await balance('Ali'), bV = await balance('Veli');
  H.check('yalnızca bir oyuncudan para çekildi', bA + bV === 195000, `Ali=${bA} Veli=${bV}`);

  // ── 15) Envanter dolu ──────────────────────────────
  H.cmd('clear Veli'); H.cmd('minecraft:give Veli minecraft:stone 2304'); await H.sleep(800);
  spawnerAt(0, -60, 2); await H.sleep(500);
  w = await openMenu(veli, p);
  out = w ? await confirm(veli, w) : '';
  H.check('envanter dolu: yere bırakıldı mesajı', /Envanteriniz dolu/.test(out), out);
  await H.sleep(500);
  const drops = Object.values(veli.entities).filter(e => e.name === 'item' && e.position.distanceTo(veli.entity.position) < 4);
  H.check('envanter dolu: yerde eşya var', drops.length >= 1, drops.length);

  // ── 16) bypass (OP) ────────────────────────────────
  H.cmd('op Ali'); await H.sleep(500);
  await cfg([zombieChance(0), maxChance(100)]);
  spawnerAt(0, -60, 2); await H.sleep(500);
  const balBefore = await balance('Ali');
  w = await openMenu(ali, p);
  out = w ? await confirm(ali, w) : '';
  H.check('bypass: başarılı', /yaver gitti/.test(out), out);
  H.check('bypass: para düşmedi', await balance('Ali') === balBefore);
  H.check('bypass: kayıt SUCCESS_BYPASS', /SUCCESS_BYPASS$/.test(auditTail()), auditTail());

  // ── 17) mark / unmark (yetkili, eklentiden önce konan spawner'lar için) ──
  spawnerAt(0, -60, 2); await H.sleep(500);
  // mineflayer yalnız bakış değişikliğini sunucuya iletmiyor; bakışı sunucuda ayarla (güneye, 30° aşağı).
  // Essentials'ın /tp'si açıyı yok saydığı için minecraft:tp.
  H.cmd('minecraft:tp Ali 0.5 -60 0.5 0 30'); await H.sleep(800);
  let fm0 = ali.chatLog.length;
  ali.chat('/sansspawner mark Veli');
  const markMsg = await H.waitChat(ali, /Spawner, Veli adına yazıldı\./, 2000, fm0);
  H.check('mark mesajı', markMsg);
  let fm;
  nbt = await H.cmdWait('data get block 0 -60 2', /has the following block data/);
  H.check('mark: player_placed ve owner yazıldı', nbt && /player_placed/.test(nbt) && /sansspawner:owner/.test(nbt), nbt && nbt.slice(0, 200));
  w = await openMenu(ali, p);
  H.check('mark sonrası menü açılmıyor', !w);
  if (w) ali.closeWindow(w);
  H.cmd('minecraft:tp Ali 0.5 -60 0.5 0 30'); await H.sleep(800);
  fm = ali.chatLog.length;
  ali.chat('/sansspawner unmark');
  H.check('unmark mesajı', await H.waitChat(ali, /artık doğal sayılıyor/, 2000, fm));
  w = await openMenu(ali, p);
  H.check('unmark sonrası menü açılıyor', !!w);
  if (w) ali.closeWindow(w);
  H.cmd('deop Ali'); await H.sleep(300);
  fm = ali.chatLog.length;
  ali.chat('/sansspawner mark');
  H.check('yetkisiz mark reddedildi', await H.waitChat(ali, /yetkiniz yok/, 2000, fm));

  fs.writeFileSync(CFG, cfgBase);
  fs.writeFileSync(SPW, spwBase);
  ali.quit(); veli.quit(); await H.sleep(500);
  await H.stopServer();
  process.exit(H.summary() ? 1 : 0);
})().catch(async e => { console.error(e); await H.stopServer(); process.exit(2); });
