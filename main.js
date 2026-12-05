process.env['NODE_TLS_REJECT_UNAUTHORIZED'] = '1'
import './config.js' 
import { createRequire } from 'module'
import path, { join } from 'path'
import {fileURLToPath, pathToFileURL} from 'url'
import { platform } from 'process'
import * as ws from 'ws'
import fs, { watchFile, unwatchFile, writeFileSync, readdirSync, statSync, unlinkSync, existsSync, readFileSync, copyFileSync, watch, rmSync, readdir, stat, mkdirSync, rename, writeFile } from 'fs'
import yargs from 'yargs'
import { spawn, spawnSync } from 'child_process'
import lodash from 'lodash'
import chalk from 'chalk'
import syntaxerror from 'syntax-error'
import { tmpdir } from 'os'
import { format } from 'util'
import P from 'pino'
import pino from 'pino'
import Pino from 'pino'
import { Boom } from '@hapi/boom'
import { makeWASocket, protoType, serialize } from './lib/simple.js'
import {Low, JSONFile} from 'lowdb'
import { mongoDB, mongoDBV2 } from './lib/mongoDB.js'
import store from './lib/store.js'
import readline from 'readline'
import NodeCache from 'node-cache'
import pkg from 'google-libphonenumber'
const { PhoneNumberUtil } = pkg
const phoneUtil = PhoneNumberUtil.getInstance()
const { CONNECTING } = ws
const { chain } = lodash
const PORT = process.env.PORT || process.env.SERVER_PORT || 3000
protoType()
serialize()

// Panel web inmediato (antes de importar Baileys para que localhost abra siempre)
global.pairing = { status: 'starting', message: 'Iniciando conexión de WhatsApp...', number: String(global.botnumber || process.env.PAIRING_NUMBER || process.env.BOT_NUMBER || '').replace(/\D/g,''), code: '', updatedAt: Date.now(), error: '' }
const _earlySet = (status, message = '', extra = {}) => {
  global.pairing = { ...(global.pairing || {}), status, message, updatedAt: Date.now(), error: status === 'error' ? (extra.error || message) : '', ...extra }
  try { fs.writeFileSync('./pairing-status.json', JSON.stringify(global.pairing, null, 2)) } catch {}
}
global.setPairingStatus = _earlySet
global.pairingApi = {
  getStatus: () => ({ ...(global.pairing || {}), registered: !!global.conn?.authState?.creds?.registered }),
  requestCode: async () => ({ ok:false, error:'El bot aún está iniciando WhatsApp. Espera unos segundos e inténtalo de nuevo.' }),
  regenerate: async () => ({ ok:false, error:'El bot aún está iniciando WhatsApp. Espera unos segundos e inténtalo de nuevo.' }),
}
try { (await import('./server.js')).default(null, PORT) } catch (e) { console.log('[BOTCRAFT] No se pudo iniciar panel:', e?.message || e) }

const { makeInMemoryStore, DisconnectReason, useMultiFileAuthState, MessageRetryMap, fetchLatestBaileysVersion, makeCacheableSignalKeyStore, jidNormalizedUser, Browsers } = await import('@whiskeysockets/baileys')
global.__filename = function filename(pathURL = import.meta.url, rmPrefix = platform !== 'win32') {
  return rmPrefix ? /file:\/\/\//.test(pathURL) ? fileURLToPath(pathURL) : pathURL : pathToFileURL(pathURL).toString();
}; global.__dirname = function dirname(pathURL) {
  return path.dirname(global.__filename(pathURL, true));
}; global.__require = function require(dir = import.meta.url) {
  return createRequire(dir);
};
global.API = (name, path = '/', query = {}, apikeyqueryname) => (name in global.APIs ? global.APIs[name] : name) + path + (query || apikeyqueryname ? '?' + new URLSearchParams(Object.entries({...query, ...(apikeyqueryname ? {[apikeyqueryname]: global.APIKeys[name in global.APIs ? global.APIs[name] : name]} : {})})) : '')
global.timestamp = { start: new Date }
const __dirname = global.__dirname(import.meta.url);
global.opts = new Object(yargs(process.argv.slice(2)).exitProcess(false).parse());
global.prefix = new RegExp('^[' + (opts['prefix'] || '*/i!#$%+£¢€¥^°=¶∆×÷π√✓©®&.\\-.@').replace(/[|\\{}()[\]^$+*.\-\^]/g, '\\$&') + ']')
global.db = new Low(/https?:\/\//.test(opts['db'] || '') ? new cloudDBAdapter(opts['db']) : new JSONFile('database.json'))
global.DATABASE = global.db; 
global.loadDatabase = async function loadDatabase() {
if (global.db.READ) {
return new Promise((resolve) => setInterval(async function() {
if (!global.db.READ) {
clearInterval(this);
resolve(global.db.data == null ? global.loadDatabase() : global.db.data);
}}, 1 * 1000));
}
if (global.db.data !== null) return;
global.db.READ = true;
await global.db.read().catch(console.error);
global.db.READ = null;
global.db.data = {
users: {},
chats: {},
stats: {},
msgs: {},
sticker: {},
settings: {},
...(global.db.data || {}),
};
global.db.chain = chain(global.db.data);
};
loadDatabase();

// Inicialización de conexiones globales
if (global.conns instanceof Array) {
console.log('Conexiones ya inicializadas...');
} else {
global.conns = [];
}

/* ------------------------------------------------*/

global.chatgpt = new Low(new JSONFile(path.join(__dirname, '/db/chatgpt.json')));
global.loadChatgptDB = async function loadChatgptDB() {
if (global.chatgpt.READ) {
return new Promise((resolve) =>
setInterval(async function() {
if (!global.chatgpt.READ) {
clearInterval(this);
resolve( global.chatgpt.data === null ? global.loadChatgptDB() : global.chatgpt.data );
}}, 1 * 1000));
}
if (global.chatgpt.data !== null) return;
global.chatgpt.READ = true;
await global.chatgpt.read().catch(console.error);
global.chatgpt.READ = null;
global.chatgpt.data = {
users: {},
...(global.chatgpt.data || {}),
};
global.chatgpt.chain = lodash.chain(global.chatgpt.data);
};
loadChatgptDB();

global.creds = 'creds.json'
global.authFile = 'BotcraftSession'
global.authFileJB  = 'BotcraftJadiBot'
/*global.rutaBot = join(__dirname, authFile)
global.rutaJadiBot = join(__dirname, authFileJB)

if (!fs.existsSync(rutaJadiBot)) {
fs.mkdirSync(rutaJadiBot)
}
*/
let {state, saveState, saveCreds} = await useMultiFileAuthState(global.authFile)
global.saveCreds = saveCreds
const msgRetryCounterMap = (MessageRetryMap) => { }
const msgRetryCounterCache = new NodeCache()

let version = [2, 3000, 1015901307]
try {
  const v = await Promise.race([
    fetchLatestBaileysVersion(),
    new Promise((_, rej) => setTimeout(() => rej(new Error('timeout obteniendo versión WA')), 8000))
  ])
  if (v?.version) version = v.version
  console.log(chalk.gray('[BOTCRAFT] Versión WA:', version.join('.')))
} catch (e) {
  console.log(chalk.yellow('[BOTCRAFT] No se pudo obtener versión WA, usando versión local:', e?.message || e))
}
let phoneNumber = process.env.PAIRING_NUMBER || process.env.BOT_NUMBER || global.botnumber || global.botNumberCode
try { (global.setPairingStatus || (()=>{}))('idle', 'Panel listo. Ingresa tu número para generar el código.', { number: String(phoneNumber||'').replace(/\D/g,'') ? '+'+String(phoneNumber).replace(/\D/g,'') : '' }) } catch {}
const methodCodeQR = false
const methodCode = true
const MethodMobile = process.argv.includes("mobile")
let rl = readline.createInterface({
input: process.stdin,
output: process.stdout,
terminal: true,
})

const question = (texto) => {
rl.clearLine(rl.input, 0)
return new Promise((resolver) => {
rl.question(texto, (respuesta) => {
rl.clearLine(rl.input, 0)
resolver(respuesta.trim())
})})
}

let opcion = '2'

const filterStrings = [
"Q2xvc2luZyBzdGFsZSBvcGVu", // "Closing stable open"
"Q2xvc2luZyBvcGVuIHNlc3Npb24=", // "Closing open session"
"RmFpbGVkIHRvIGRlY3J5cHQ=", // "Failed to decrypt"
"U2Vzc2lvbiBlcnJvcg==", // "Session error"
"RXJyb3I6IEJhZCBNQUM=", // "Error: Bad MAC" 
"RGVjcnlwdGVkIG1lc3NhZ2U=" // "Decrypted message" 
]
console.info = () => {} 
console.debug = () => {} 
['log', 'warn', 'error'].forEach(methodName => redefineConsoleMethod(methodName, filterStrings))
const usePairingCode = true
let connectionOptions = {
logger: pino({ level: 'silent' }),
printQRInTerminal: false,
mobile: MethodMobile,
browser: Browsers.ubuntu('Chrome'),
auth: {
creds: state.creds,
keys: makeCacheableSignalKeyStore(state.keys, Pino({ level: "fatal" }).child({ level: "fatal" })),
},
markOnlineOnConnect: true,
generateHighQualityLinkPreview: true,
syncFullHistory: false,
getMessage: async (clave) => {
let jid = jidNormalizedUser(clave.remoteJid)
let msg = await store.loadMessage(jid, clave.id)
return msg?.message || ""
},
msgRetryCounterCache,
msgRetryCounterMap,
defaultQueryTimeoutMs: undefined,
version,
}
global.conn = makeWASocket(connectionOptions)
let conn = global.conn
// Bind básicos inmediatos (reloadHandler volverá a enlazar después)
try { conn.ev.on('connection.update', (u) => connectionUpdate(u)) } catch {}
try { conn.ev.on('creds.update', saveCreds) } catch {}

// ===== BOTCRAFT ACADEMY PAIRING SYSTEM (nuevo) =====
global.pairing = { ...(global.pairing || {}), status: 'idle', message: 'Listo para vincular.', number: global.pairing?.number || '', code: global.pairing?.code || '', updatedAt: Date.now(), error: '' }
const setPairingStatus = (status, message = '', extra = {}) => {
  global.pairing = { ...(global.pairing || {}), status, message, updatedAt: Date.now(), error: status === 'error' ? (extra.error || message) : '', ...extra }
  try { fs.writeFileSync('./pairing-status.json', JSON.stringify(global.pairing, null, 2)) } catch {}
}
global.setPairingStatus = setPairingStatus
let pairingNumber = null
let pairingInFlight = false

async function waitForSocketReady(timeoutMs = 15000) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    const c = global.conn
    const wsOpen = c?.ws?.socket?.readyState === 1
    const connecting = c?.ws?.isConnecting
    if (wsOpen || connecting || c?.user) return true
    await new Promise(r => setTimeout(r, 500))
  }
  return false
}

async function requestPairingCode(forceNew = false) {
  if (!pairingNumber) { setPairingStatus('error', 'Falta el número telefónico.', { error: 'Falta el número telefónico.' }); return { ok:false, error:'Falta el número telefónico.' }; }
  if (global.conn?.authState?.creds?.registered) { setPairingStatus('connected', 'Dispositivo ya vinculado.', { code: '' }); return { ok:true, already:true }; }
  if (pairingInFlight && !forceNew) return { ok:false, error:'Ya se está generando un código. Espera...' };
  pairingInFlight = true
  setPairingStatus('generating', 'Generando código de vinculación desde WhatsApp...', { number: '+' + pairingNumber, code: '' })
  try {
    const ready = await waitForSocketReady(25000)
    if (!ready) console.log(chalk.yellow('[PAIRING] Socket tardó en estar listo, intentando igual...'))
    await new Promise(r => setTimeout(r, 2500))
    const conn = global.conn
    if (conn?.authState?.creds?.registered) { setPairingStatus('connected', 'Dispositivo ya vinculado.', { code: '' }); return { ok:true, already:true }; }
    // Código real generado por WhatsApp/Baileys (nunca aleatorio)
    let code = await global.conn.requestPairingCode(pairingNumber)
    code = (String(code || '').match(/.{1,4}/g)?.join('-') || String(code || '')).toUpperCase()
    if (!code) throw new Error('WhatsApp no devolvió un código válido.')
    try { fs.writeFileSync('./ultimo-codigo.txt', code + '\n') } catch {}
    try { spawnSync('termux-clipboard-set', [code], { stdio: 'ignore' }); } catch {}
    setPairingStatus('waiting', 'Código generado. Esperando vinculación en WhatsApp...', { number: '+' + pairingNumber, code })
    console.log('')
    console.log(chalk.hex('#C8A84B').bold('╔══════════════════════════════════════════════╗'))
    console.log(chalk.hex('#C8A84B').bold('║') + chalk.white.bold('      BOTCRAFT ACADEMY · VINCULACIÓN          ') + chalk.hex('#C8A84B').bold('║'))
    console.log(chalk.hex('#C8A84B').bold('╚══════════════════════════════════════════════╝'))
    console.log(chalk.white('  Número : ') + chalk.hex('#7DD3A8').bold('+' + pairingNumber))
    console.log(chalk.white('  Código : ') + chalk.hex('#F5D76E').bold(code))
    console.log(chalk.gray('  Estado : Esperando vinculación en WhatsApp'))
    console.log(chalk.gray('  Ingresa el código en: Dispositivos vinculados > Vincular con número'))
    console.log('')
    return { ok:true, code, number:'+' + pairingNumber }
  } catch (e) {
    const msg = e?.output?.statusCode ? `WhatsApp error ${e.output.statusCode}: ${e.message || 'No se pudo vincular el dispositivo'}` : (e?.message || String(e))
    setPairingStatus('error', 'No se pudo generar el código. ' + msg, { error: msg, number: '+' + pairingNumber })
    console.log(chalk.bold.red('Error generando código:'), msg)
    return { ok:false, error: msg }
  } finally {
    pairingInFlight = false
  }
}

global.requestPairing = requestPairingCode
global.pairingApi = {
  getStatus: () => ({ ...global.pairing, registered: !!global.conn?.authState?.creds?.registered }),
  requestCode: async (number) => {
    const clean = String(number || '').replace(/\D/g,'')
    if (!clean || clean.length < 8) return { ok:false, error:'Número inválido. Usa prefijo internacional, ej: 50369635962.' }
    pairingNumber = clean
    phoneNumber = '+' + clean
    if (global.conn?.authState?.creds?.registered) { setPairingStatus('connected', 'El dispositivo ya está vinculado.', { number:'+'+clean }); return { ok:true, already:true }; }
    return await requestPairingCode(true)
  },
  regenerate: async (number) => {
    const clean = String(number || pairingNumber || '').replace(/\D/g,'')
    if (!clean) return { ok:false, error:'No hay número para regenerar.' }
    if (global.conn?.authState?.creds?.registered) return { ok:false, error:'Ya está vinculado. Borra la sesión si deseas vincular otro número.' }
    pairingNumber = clean
    phoneNumber = '+' + clean
    pairingInFlight = false
    setPairingStatus('generating', 'Regenerando código nuevo desde conexión real de WhatsApp...', { number:'+'+clean, code:'' })
    try { global.conn?.ev?.removeAllListeners() } catch {}
    try { global.conn?.ws?.close() } catch {}
    try { rmSync('./' + authFile, { recursive: true, force: true }) } catch {}
    try { mkdirSync('./' + authFile, { recursive: true }) } catch {}
    const fresh = await useMultiFileAuthState(global.authFile)
    saveCreds = fresh.saveCreds
    global.saveCreds = fresh.saveCreds
    state = fresh.state
    connectionOptions = { ...connectionOptions, auth: { creds: fresh.state.creds, keys: makeCacheableSignalKeyStore(fresh.state.keys, Pino({ level: 'fatal' }).child({ level: 'fatal' })) } }
    global.conn = makeWASocket(connectionOptions)
    conn = global.conn
    const conn2 = global.conn
    try {
      const h = global.__handler || (typeof handler !== 'undefined' ? handler : null)
      if (h?.handler) {
        conn2.handler = h.handler.bind(global.conn)
        conn2.connectionUpdate = connectionUpdate.bind(global.conn)
        conn2.credsUpdate = fresh.saveCreds.bind(global.conn, true)
        global.saveCreds = fresh.saveCreds
        conn2.ev.on('messages.upsert', conn2.handler)
        conn2.ev.on('connection.update', conn2.connectionUpdate)
        conn2.ev.on('creds.update', conn2.credsUpdate)
      } else {
        conn2.ev.on('connection.update', connectionUpdate.bind(global.conn))
        conn2.ev.on('creds.update', fresh.saveCreds)
      }
    } catch (e) {
      try { conn2.ev.on('connection.update', connectionUpdate.bind(global.conn)) } catch {}
      try { conn2.ev.on('creds.update', fresh.saveCreds) } catch {}
    }
    return await requestPairingCode(true)
  }
}


if (!fs.existsSync(`./${authFile}/creds.json`) && !global.conn.authState.creds.registered) {
  const prefilled = String(global.botnumber || phoneNumber || '').replace(/\D/g, '')
  if (prefilled) {
    pairingNumber = prefilled
    phoneNumber = '+' + prefilled
    setPairingStatus('generating', 'Número detectado. Generando código real de WhatsApp...', { number: '+' + prefilled })
    setTimeout(() => { global.requestPairing?.(true).catch?.(console.error) }, 4000)
  } else {
    let addNumber
    do {
      phoneNumber = await question(chalk.bgBlack(chalk.bold.greenBright(`Ingresa tu número de WhatsApp con código de país.\n${chalk.bold.yellowBright("Ejemplo: 50369635962")}\n${chalk.bold.magentaBright('---> ')}`)))
      phoneNumber = (phoneNumber || '').replace(/\D/g,'')
      if (phoneNumber) addNumber = phoneNumber
    } while (!addNumber)
    phoneNumber = '+' + addNumber
    try { rl.close() } catch {}
    pairingNumber = addNumber
    setPairingStatus('generating', 'Número recibido. Generando código real de WhatsApp...', { number:'+'+addNumber })
    setTimeout(() => { global.requestPairing?.(true).catch?.(console.error) }, 2000)
  }
}

conn.isInit = false
conn.well = false

if (!opts['test']) {
if (global.db) setInterval(async () => {
if (global.db.data) await global.db.write()
if (opts['autocleartmp'] && (global.support || {}).find) (tmp = [os.tmpdir(), 'tmp', "BotcraftJadiBot"], tmp.forEach(filename => cp.spawn('find', [filename, '-amin', '2', '-type', 'f', '-delete'])))}, 30 * 1000)}
async function getMessage(key) {
if (store) {
} return {
conversation: 'SimpleBot',
}}
async function connectionUpdate(update) {  
const {connection, lastDisconnect, isNewLogin, qr} = update
global.stopped = connection
const conn = global.conn
if (isNewLogin) conn.isInit = true
if (qr && usePairingCode && !conn?.authState?.creds?.registered && typeof global.requestPairing === 'function') {
  console.log(chalk.cyan('Solicitando código de vinculación...'))
  setTimeout(() => { global.requestPairing().catch(console.error) }, 2500)
}
if (connection === 'connecting' && usePairingCode && !conn?.authState?.creds?.registered && typeof global.requestPairing === 'function') {
  if ((global.pairing?.status === 'idle' || global.pairing?.status === 'error') && pairingNumber) {
    setTimeout(() => { global.requestPairing().catch(console.error) }, 4000)
  }
}
const code = lastDisconnect?.error?.output?.statusCode || lastDisconnect?.error?.output?.payload?.statusCode
if (code && code !== DisconnectReason.loggedOut && global.conn?.ws?.socket == null && conn?.authState?.creds?.registered) {
  await global.reloadHandler(true).catch(console.error)
  global.timestamp.connect = new Date
}
if (global.db.data == null) loadDatabase()
/* QR desactivado: solo código de 8 dígitos */
if (connection == 'open') {
  setPairingStatus('connected', 'Dispositivo vinculado y conectado correctamente.', { number: pairingNumber ? ('+'+pairingNumber) : (global.pairing?.number||'') , code: '' })
  console.log(chalk.bold.greenBright(`\n❒⸺⸺⸺⸺【• BOTCRAFT ACADEMY •】⸺⸺⸺⸺❒\n│\n│ 🟢 Conectado a WhatsApp exitosamente.\n│\n❒⸺⸺⸺⸺【• CONECTADO •】⸺⸺⸺⸺❒`))
}
let reason = new Boom(lastDisconnect?.error)?.output?.statusCode
if (connection === 'close') {
  const registered = !!conn?.authState?.creds?.registered
  if (!registered && global.pairing?.status !== 'generating') {
    const reasonText = reason || 'desconocida'
    setPairingStatus('error', 'No se pudo vincular el dispositivo (código ' + reasonText + '). Pulsa "Regenerar código" para intentar de nuevo.', { error: String(reasonText) })
  }
  if (reason === DisconnectReason.badSession) {
    console.log(chalk.bold.yellow(`⚠️ Sesión inválida. Borra ${global.authFile} o usa "Regenerar código".`))
    if (!registered) setPairingStatus('error', 'Sesión inválida. Regenera el código para crear una sesión nueva.', { error: 'bad_session' })
  } else if (reason === DisconnectReason.connectionClosed) {
    console.log(chalk.bold.magentaBright("⚠️ Conexión cerrada."))
    if (registered) await global.reloadHandler(true).catch(console.error)
  } else if (reason === DisconnectReason.connectionLost) {
    console.log(chalk.bold.blueBright("⚠️ Conexión perdida con el servidor."))
    if (registered) await global.reloadHandler(true).catch(console.error)
  } else if (reason === DisconnectReason.connectionReplaced) {
    console.log(chalk.bold.yellowBright("⚠️ Conexión reemplazada por otra sesión. Cierra la otra sesión."))
  } else if (reason === DisconnectReason.loggedOut) {
    console.log(chalk.bold.redBright(`⚠️ Sesión cerrada por WhatsApp (401). Borra ${global.authFile} y genera un código nuevo.`))
    try { fs.rmSync('./' + authFile, { recursive: true, force: true }) } catch {}
    if (!registered) setPairingStatus('error', 'WhatsApp cerró la sesión (401). Genera un código nuevo desde el panel.', { error: 'logged_out' })
    // No recargar en bucle cuando no está registrado; el usuario debe regenerar.
  } else if (reason === DisconnectReason.restartRequired) {
    console.log(chalk.bold.cyanBright("🌸 Reinicio requerido por WhatsApp, reconectando..."))
    await global.reloadHandler(true).catch(console.error)
  } else if (reason === DisconnectReason.timedOut) {
    console.log(chalk.bold.yellowBright("⌛ Tiempo de conexión agotado."))
    if (registered) await global.reloadHandler(true).catch(console.error)
  } else {
    console.log(chalk.bold.redBright(`⚠️ Desconexión: ${reason || 'desconocida'}`))
    if (registered) await global.reloadHandler(true).catch(console.error)
    else console.log(chalk.bold.yellow('Vinculación no completada. Abre el panel y pulsa "Regenerar código".'))
  }
}
}
process.on('uncaughtException', console.error);

async function connectSubBots() {
const subBotDirectory = './BotcraftJadiBot';
if (!existsSync(subBotDirectory)) {
console.log('🌙 Botcraft Bot no tiene Sub-Bots vinculados.');
return;
}

const subBotFolders = readdirSync(subBotDirectory).filter(file => 
statSync(join(subBotDirectory, file)).isDirectory()
);

const botPromises = subBotFolders.map(async folder => {
const authFile = join(subBotDirectory, folder);
if (existsSync(join(authFile, 'creds.json'))) {
return await connectionUpdate(authFile);
}
});

const bots = await Promise.all(botPromises);
global.conns = bots.filter(Boolean);
console.log(chalk.bold.greenBright(`🌙 Todos los Sub-Bots se conectaron con éxito.`))
}

(async () => {
global.conns = [];

const mainBotAuthFile = 'BotcraftSession';
try {
const mainBot = await connectionUpdate(mainBotAuthFile);
global.conns.push(mainBot);
console.log(chalk.bold.greenBright(`🟢 Botcraft Bot conectado correctamente.`))

await connectSubBots();
} catch (error) {
console.error(chalk.bold.cyanBright(`🥀 Error al iniciar Botcraft Bot: `, error))
}
})();

let isInit = true;
let handler = await import('./handler.js');
global.__handler = handler;
global.reloadHandler = async function(restatConn) {
try {
const Handler = await import(`./handler.js?update=${Date.now()}`).catch(console.error);
if (Object.keys(Handler || {}).length) handler = Handler;
} catch (e) {
console.error(e);
}
if (restatConn) {
const oldChats = global.conn.chats;
try {
global.conn.ws.close();
} catch { }
conn.ev.removeAllListeners();
global.conn = makeWASocket(connectionOptions, {chats: oldChats});
conn = global.conn;
isInit = true;
}
if (!isInit) {
conn.ev.off('messages.upsert', conn.handler)
conn.ev.off('connection.update', conn.connectionUpdate)
conn.ev.off('creds.update', conn.credsUpdate)
}

conn.handler = handler.handler.bind(global.conn)
conn.connectionUpdate = connectionUpdate.bind(global.conn)
conn.credsUpdate = (global.saveCreds || saveCreds).bind(global.conn, true)

const currentDateTime = new Date()
const messageDateTime = new Date(conn.ev)
if (currentDateTime >= messageDateTime) {
const chats = Object.entries(conn.chats).filter(([jid, chat]) => !jid.endsWith('@g.us') && chat.isChats).map((v) => v[0])
} else {
const chats = Object.entries(conn.chats).filter(([jid, chat]) => !jid.endsWith('@g.us') && chat.isChats).map((v) => v[0])}

conn.ev.on('messages.upsert', conn.handler)
conn.ev.on('connection.update', conn.connectionUpdate)
conn.ev.on('creds.update', conn.credsUpdate)
isInit = false
return true
}

const pluginFolder = global.__dirname(join(__dirname, './plugins/index'))
const pluginFilter = (filename) => /\.js$/.test(filename)
global.plugins = {}
async function filesInit() {
for (const filename of readdirSync(pluginFolder).filter(pluginFilter)) {
try {
const file = global.__filename(join(pluginFolder, filename))
const module = await import(file)
global.plugins[filename] = module.default || module
} catch (e) {
conn.logger.error(e)
delete global.plugins[filename]
}}}
filesInit().then((_) => Object.keys(global.plugins)).catch(console.error)

global.reload = async (_ev, filename) => {
if (pluginFilter(filename)) {
const dir = global.__filename(join(pluginFolder, filename), true)
if (filename in global.plugins) {
if (existsSync(dir)) conn.logger.info(` SE ACTULIZADO - '${filename}' CON ÉXITO`)
else {
conn.logger.warn(`SE ELIMINO UN ARCHIVO : '${filename}'`)
return delete global.plugins[filename];
}
} else conn.logger.info(`SE DETECTO UN NUEVO PLUGINS : '${filename}'`)
const err = syntaxerror(readFileSync(dir), filename, {
sourceType: 'module',
allowAwaitOutsideFunction: true,
});
if (err) conn.logger.error(`SE DETECTO UN ERROR DE SINTAXIS | SYNTAX ERROR WHILE LOADING '${filename}'\n${format(err)}`);
else {
try {
const module = (await import(`${global.__filename(dir)}?update=${Date.now()}`));
global.plugins[filename] = module.default || module;
} catch (e) {
conn.logger.error(`HAY UN ERROR REQUIERE EL PLUGINS '${filename}\n${format(e)}'`);
} finally {
global.plugins = Object.fromEntries(Object.entries(global.plugins).sort(([a], [b]) => a.localeCompare(b)));
}}}};
Object.freeze(global.reload);
watch(pluginFolder, global.reload);
await global.reloadHandler();
async function _quickTest() {
const test = await Promise.all([
spawn('ffmpeg'),
spawn('ffprobe'),
spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-filter_complex', 'color', '-frames:v', '1', '-f', 'webp', '-']),
spawn('convert'),
spawn('magick'),
spawn('gm'),
spawn('find', ['--version']),
].map((p) => {
return Promise.race([
new Promise((resolve) => {
p.on('close', (code) => {
resolve(code !== 127);
});
}),
new Promise((resolve) => {
p.on('error', (_) => resolve(false));
})]);
}));
const [ffmpeg, ffprobe, ffmpegWebp, convert, magick, gm, find] = test;
const s = global.support = {ffmpeg, ffprobe, ffmpegWebp, convert, magick, gm, find};
Object.freeze(global.support);
}
function clearTmp() {
const tmpDir = join(__dirname, 'tmp')
const filenames = readdirSync(tmpDir)
filenames.forEach(file => {
const filePath = join(tmpDir, file)
unlinkSync(filePath)})
}
function purgeSession() {
let prekey = []
let directorio = readdirSync("./BotcraftSession")
let filesFolderPreKeys = directorio.filter(file => {
return file.startsWith('pre-key-')
})
prekey = [...prekey, ...filesFolderPreKeys]
filesFolderPreKeys.forEach(files => {
unlinkSync(`./BotcraftSession/${files}`)
})
} 
function purgeSessionSB() {
try {
const listaDirectorios = readdirSync(`./${authFileJB}/`);
let SBprekey = [];
listaDirectorios.forEach(directorio => {
if (statSync(`./${authFileJB}/${directorio}`).isDirectory()) {
const DSBPreKeys = readdirSync(`./${authFileJB}/${directorio}`).filter(fileInDir => {
return fileInDir.startsWith('pre-key-')
})
SBprekey = [...SBprekey, ...DSBPreKeys];
DSBPreKeys.forEach(fileInDir => {
if (fileInDir !== 'creds.json') {
unlinkSync(`./${authFileJB}/${directorio}/${fileInDir}`)
}})
}})
if (SBprekey.length === 0) {
console.log(chalk.bold.green(`\n╭» 🟡 BotcraftJadiBot 🟡\n│→ NADA POR ELIMINAR \n╰― ― ― ― ― ― ― ― ― ― ― ― ― ― ― ― ― ― ― 🗑️♻️`))
} else {
console.log(chalk.bold.cyanBright(`\n╭» ⚪ BotcraftJadiBot ⚪\n│→ ARCHIVOS NO ESENCIALES ELIMINADOS\n╰― ― ― ― ― ― ― ― ― ― ― ― ― ― ― ― ― ― ― 🗑️♻️`))
}} catch (err) {
console.log(chalk.bold.red(`\n╭» 🔴 BotcraftJadiBot 🔴\n│→ OCURRIÓ UN ERROR\n╰― ― ― ― ― ― ― ― ― ― ― ― ― ― ― ― ― ― ― 🗑️♻️\n` + err))
}}
function purgeOldFiles() {
const directories = ['./BotcraftSession/', './BotcraftJadiBot/']
directories.forEach(dir => {
readdirSync(dir, (err, files) => {
if (err) throw err
files.forEach(file => {
if (file !== 'creds.json') {
const filePath = path.join(dir, file);
unlinkSync(filePath, err => {
if (err) {
console.log(chalk.bold.red(`\n╭» 🔴 ARCHIVO 🔴\n│→ ${file} NO SE LOGRÓ BORRAR\n╰― ― ― ― ― ― ― ― ― ― ― ― ― ― ― ― ― ― ― 🗑️❌\n` + err))
} else {
console.log(chalk.bold.green(`\n╭» 🟣 ARCHIVO 🟣\n│→ ${file} BORRADO CON ÉXITO\n╰― ― ― ― ― ― ― ― ― ― ― ― ― ― ― ― ― ― ― 🗑️♻️`))
} }) }
}) }) }) }
function redefineConsoleMethod(methodName, filterStrings) {
const originalConsoleMethod = console[methodName]
console[methodName] = function() {
const message = arguments[0]
if (typeof message === 'string' && filterStrings.some(filterString => message.includes(atob(filterString)))) {
arguments[0] = ""
}
originalConsoleMethod.apply(console, arguments)
}}
setInterval(async () => {
if (stopped === 'close' || !conn || !conn.user) return
await clearTmp()
console.log(chalk.bold.cyanBright(`\n╭» 🟢 MULTIMEDIA 🟢\n│→ ARCHIVOS DE LA CARPETA TMP ELIMINADAS\n╰― ― ― ― ― ― ― ― ― ― ― ― ― ― ― ― ― ― ― 🗑️♻️`))}, 1000 * 60 * 4) // 4 min 

setInterval(async () => {
if (stopped === 'close' || !conn || !conn.user) return
await purgeOldFiles()
console.log(chalk.bold.cyanBright(`\n╭» 🟠 ARCHIVOS 🟠\n│→ ARCHIVOS RESIDUALES ELIMINADAS\n╰― ― ― ― ― ― ― ― ― ― ― ― ― ― ― ― ― ― ― 🗑️♻️`))}, 1000 * 60 * 10)

_quickTest().then(() => conn.logger.info(chalk.bold(`🟢 HECHO\n`.trim()))).catch(console.error)

let file = fileURLToPath(import.meta.url)
watchFile(file, () => {
unwatchFile(file)
console.log(chalk.bold.greenBright("Actualizado"))
import(`${file}?update=${Date.now()}`)
})

async function isValidPhoneNumber(number) {
try {
number = number.replace(/\s+/g, '')
// Si el número empieza con '+521' o '+52 1', quitar el '1'
if (number.startsWith('+521')) {
number = number.replace('+521', '+52'); // Cambiar +521 a +52
} else if (number.startsWith('+52') && number[4] === '1') {
number = number.replace('+52 1', '+52'); // Cambiar +52 1 a +52
}
const parsedNumber = phoneUtil.parseAndKeepRawInput(number)
return phoneUtil.isValidNumber(parsedNumber)
} catch (error) {
return false
}}