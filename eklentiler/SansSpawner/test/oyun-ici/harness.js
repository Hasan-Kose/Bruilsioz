// Sunucu + bot test iskeleti. Sunucuyu alt süreç olarak başlatır, konsola komut yazar,
// mineflayer botlarını bağlar, sohbet ve konsol satırlarında beklemeyi sağlar.
const { spawn } = require('child_process');
const mineflayer = require('mineflayer');
const { Vec3 } = require('vec3');

const SRV = process.env.SRV;
const JAVA = process.env.JAVA;
const nbt = require('prismarine-nbt');

/** Sohbet bileşenini (JSON, NBT ya da metin) düz metne çevirir. */
function text(o) {
  if (o == null) return '';
  if (typeof o === 'object' && !Array.isArray(o) && typeof o.type === 'string' && 'value' in o && !('text' in o)) {
    try { return text(nbt.simplify(o)); } catch { return text(o.value); }
  }
  if (typeof o === 'string') { try { return text(JSON.parse(o)); } catch { return o; } }
  if (Array.isArray(o)) return o.map(text).join('');
  if (typeof o === 'object') {
    if (o.json) return text(o.json);
    let s = (o.text ?? '') + (o[''] ?? '') + (o.translate ?? '');
    if (o.extra) s += text(o.extra);
    return s;
  }
  return String(o);
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

let proc, lines = [], results = [];

function startServer() {
  return new Promise((resolve, reject) => {
    proc = spawn(JAVA, ['-Xmx2G', '-Dstdout.encoding=UTF-8', '-Dstderr.encoding=UTF-8', '-jar', 'paper.jar', '--nogui'], { cwd: SRV });
    let buf = '';
    const onData = d => {
      buf += d.toString();
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const l = buf.slice(0, i).replace(/\x1b\[[0-9;]*m/g, '');
        buf = buf.slice(i + 1);
        lines.push(l);
        if (process.env.VERBOSE) console.log('[srv] ' + l);
        if (/Done \(/.test(l)) {
          // Düz dünyada slime'lar botları öldürmesin; eklentinin işleyişini etkilemez.
          proc.stdin.write('difficulty peaceful\n');
          resolve();
        }
      }
    };
    proc.stdout.on('data', onData);
    proc.stderr.on('data', onData);
    proc.on('exit', c => reject(new Error('server exited ' + c)));
    setTimeout(() => reject(new Error('server start timeout')), 240000);
  });
}

function cmd(c) { proc.stdin.write(c + '\n'); }

/** Konsola komut yazar ve deseni sağlayan ilk yeni satırı döner. */
async function cmdWait(c, re, ms = 5000) {
  const from = lines.length;
  cmd(c);
  return waitLine(re, ms, from);
}

async function waitLine(re, ms = 5000, from = lines.length) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    for (let i = from; i < lines.length; i++) if (re.test(lines[i])) return lines[i];
    await sleep(100);
  }
  return null;
}

// Yalnızca bu testin başlattığı yerel Paper alt sürecini sonlandırır.
async function crashServer() {
  const child = proc;
  if (!child || child.exitCode !== null || child.signalCode !== null) throw new Error('Paper çalışmıyor');
  const exited = require('node:events').once(child, 'exit');
  if (!child.kill('SIGKILL')) throw new Error('Paper durdurulamadı');
  const [, signal] = await exited;
  proc = null;
  if (signal !== 'SIGKILL') throw new Error('Beklenmeyen kapanış');
}

async function stopServer() {
  if (!proc) return;
  cmd('stop');
  await new Promise(r => { proc.on('exit', r); setTimeout(r, 30000); });
}

function joinBot(name) {
  return new Promise((resolve, reject) => {
    const bot = mineflayer.createBot({ host: '127.0.0.1', port: 25599, username: name, version: '26.1', auth: 'offline' });
    bot.chatLog = [];
    bot.on('messagestr', (m, pos) => { const l = (pos === 'game_info' ? '[AB] ' : '') + m; bot.chatLog.push(l); if (process.env.VERBOSE) console.log(`[${name} chat] ${l}`); });
    // mineflayer 26.1 verisinde büyülü aletlerin kazma süresi hesabı çöküyor; sabit süre yeterli.
    bot.once('spawn', () => { bot.digTime = () => 3000; });
    // mineflayer aksiyon çubuğu paketini metne çevirmiyor; NBT'den biz çözüyoruz.
    bot._client.on('packet', (data, meta) => { if (meta.name === 'action_bar') bot.chatLog.push('[AB] ' + text(data.text)); });
    bot.once('spawn', () => resolve(bot));
    bot.once('kicked', r => reject(new Error('kicked: ' + JSON.stringify(r))));
    bot.once('error', reject);
    setTimeout(() => reject(new Error('bot join timeout')), 30000);
  });
}

async function waitChat(bot, re, ms = 5000, from = bot.chatLog.length) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    for (let i = from; i < bot.chatLog.length; i++) if (re.test(bot.chatLog[i])) return bot.chatLog[i];
    await sleep(100);
  }
  return null;
}

function check(name, ok, info = '') {
  results.push({ name, ok: !!ok });
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${name}${info !== '' ? ' -> ' + info : ''}`);
}

function summary() {
  const f = results.filter(r => !r.ok);
  console.log(`\n=== ${results.length - f.length}/${results.length} geçti ===`);
  f.forEach(r => console.log('  FAIL: ' + r.name));
  return f.length;
}

function itemName(it) {
  if (!it) return null;
  try { return it.customName ? String(it.customName) : it.displayName; } catch { return it.name; }
}

module.exports = { text, startServer, stopServer, crashServer, cmd, cmdWait, waitLine, joinBot, waitChat, check, summary, sleep, Vec3, lines, itemName };
