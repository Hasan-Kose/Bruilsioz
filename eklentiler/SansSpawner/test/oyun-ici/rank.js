// LuckPerms ile rütbe bonusu ve üst sınır.
const fs = require('fs'), path = require('path');
const H = require('./harness');
const { Vec3, text } = H;
const loreOf = it => { try { return (it.customLore || []).map(text).join(' | '); } catch { return ''; } };
async function openMenu(bot, p) {
  bot.setControlState('sneak', true); await H.sleep(300);
  const win = new Promise(r => { bot.once('windowOpen', r); setTimeout(() => r(null), 2500); });
  await bot.lookAt(p.offset(0.5, 0.5, 0.5), true);
  await bot.activateBlock(bot.blockAt(p)).catch(() => {});
  const w = await win; bot.setControlState('sneak', false); return w;
}
// LuckPerms izni birkaç tick gecikebilir: menüyü desen görünene dek (en çok 6 kez) yeniden aç.
async function menuUntil(bot, p, re) {
  let l = '';
  for (let i = 0; i < 6; i++) {
    const w = await openMenu(bot, p);
    l = w ? w.slots.slice(0, 45).filter(Boolean).map(loreOf).join(' | ') : '';
    if (w) bot.closeWindow(w);
    if (re.test(l)) break;
    await H.sleep(700);
  }
  return l;
}
(async () => {
  await H.startServer();
  H.cmd('gamerule doMobSpawning false'); H.cmd('gamerule spawnerBlocksWork false');
  const ali = await H.joinBot('Ali');
  await H.sleep(1000);
  H.cmd('deop Ali'); H.cmd('gamemode survival Ali'); H.cmd('eco set Ali 100000'); H.cmd('tp Ali 0.5 -60 0.5 0 0');
  H.cmd('setblock 0 -60 2 minecraft:spawner{SpawnData:{entity:{id:"minecraft:blaze"}}}');
  await H.sleep(1000);
  const p = new Vec3(0, -60, 2);
  // BLAZE: temel %30, silk +%5, sınır %85
  let w = await openMenu(ali, p); let l = w ? w.slots.slice(0, 45).filter(Boolean).map(loreOf).join(' | ') : '';
  H.check('bonus yok: rütbe +%0, toplam %30', /Rütbeniz ek şans vermiyor\./.test(l) && /ᴅᴜʀᴜᴍ › Kullanırsanız şansa \+%5 eklenir\./.test(l) && /Bu denemede kazanma payı %30\./.test(l), l);
  if (w) ali.closeWindow(w);

  await H.cmdWait('lp user Ali permission set sansspawner.bonus.5 true', /Set|ayarland/i, 8000);
  await H.cmdWait('lp user Ali permission set sansspawner.bonus.12.5 true', /Set|ayarland/i, 8000);
  w = null; l = await menuUntil(ali, p, /Rütbeniz şansa \+%12,5 ekliyor/);
  H.check('iki bonus yetkisinden en yükseği (+%12,5)', /Rütbeniz şansa \+%12,5 ekliyor/.test(l), l);
  H.check('toplam %42,5', /Bu denemede kazanma payı %42,5\./.test(l));
  if (w) ali.closeWindow(w);

  // Grup üzerinden + sınır
  await H.cmdWait('lp creategroup vip', /vip/i, 8000);
  await H.cmdWait('lp group vip permission set sansspawner.bonus.60 true', /Set|ayarland/i, 8000);
  await H.cmdWait('lp user Ali parent add vip', /vip/i, 8000);
  w = null; l = await menuUntil(ali, p, /Rütbeniz şansa \+%60 ekliyor/);
  H.check('grup bonusu (+%60) geçerli', /Rütbeniz şansa \+%60 ekliyor/.test(l), l);
  H.check('toplam üst sınırda (%85)', /Bu denemede kazanma payı %85\./.test(l));
  if (w) ali.closeWindow(w);

  // false değerli yetki sayılmaz
  await H.cmdWait('lp group vip permission set sansspawner.bonus.60 false', /Set|ayarland/i, 8000);
  w = null; l = await menuUntil(ali, p, /Rütbeniz şansa \+%12,5 ekliyor/);
  H.check('false yetki sayılmıyor (+%12,5\'e döndü)', /Rütbeniz şansa \+%12,5 ekliyor/.test(l), l);
  if (w) ali.closeWindow(w);

  // Bedel çarpanı (cost-multipliers): en yüksek izinli çarpan
  const CFG = path.join(process.env.SRV, 'plugins/SansSpawner/config.yml');
  fs.writeFileSync(CFG, fs.readFileSync(CFG, 'utf8').replace('cost-multipliers: {}', 'cost-multipliers:\n  test.cag.3: 1.5\n  test.cag.5: 2.5'));
  await H.cmdWait('sansspawner reload', /yenilendi/);
  w = await openMenu(ali, p); l = w ? w.slots.slice(0, 45).filter(Boolean).map(loreOf).join(' | ') : '';
  H.check('çarpan izni yokken bedel 25.000', /Bir deneme 25\.000 ⛃ akçe tutar\./.test(l), l);
  if (w) ali.closeWindow(w);
  await H.cmdWait('lp user Ali permission set test.cag.3 true', /Set|ayarland/i, 8000);
  await H.cmdWait('lp user Ali permission set test.cag.5 true', /Set|ayarland/i, 8000);
  w = null; l = await menuUntil(ali, p, /Bir deneme 62\.500 ⛃ akçe tutar\./);
  H.check('en yüksek çarpan (×2,5) → 62.500', /Bir deneme 62\.500 ⛃ akçe tutar\./.test(l), l);
  w = await openMenu(ali, p);
  if (w) {
    await ali.clickWindow(31, 0, 0).catch(() => {}); await H.sleep(800);
  }
  const bal = await H.cmdWait('balance Ali', /\$[\d,.]+/);
  H.check('çarpanlı bedel bakiyeden düştü (37.500 kaldı)', bal && /\$37,500/.test(bal), bal);

  ali.quit(); await H.sleep(500);
  await H.stopServer();
  process.exit(H.summary() ? 1 : 0);
})().catch(async e => { console.error(e); await H.stopServer(); process.exit(2); });
