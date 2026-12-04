import fs from 'fs'
import os from 'os'
import moment from 'moment-timezone'
import { createRequire } from 'module'

const require = createRequire(import.meta.url)

let handler = async (m, { conn, usedPrefix }) => {
  try {
    await m.react('🎓').catch(() => {})
    const pkg = require('../package.json')
    const botname = global.botname || 'BOTCRAFT ACADEMY'
    const dev = global.dev || 'By BOTCRAFT ACADEMY'
    const owner = (global.owner?.[0]?.[0] || '50375638328')
    const ownerFmt = owner.startsWith('+') ? owner : `+${owner}`
    const user = '@' + m.sender.split('@')[0]
    const tz = 'America/El_Salvador'
    const fecha = moment().tz(tz).format('DD/MM/YYYY')
    const hora = moment().tz(tz).format('HH:mm:ss')
    const uptime = clockString(process.uptime() * 1000)
    const totalreg = Object.keys(global.db?.data?.users || {}).length
    const chats = Object.keys(global.db?.data?.chats || {}).length
    const plugins = Object.values(global.plugins || {}).filter(v => v.help && v.tags)

    const categories = {}
    for (const p of plugins) {
      for (const t of (p.tags || [])) {
        const tag = String(t || 'otros').toLowerCase()
        categories[tag] = categories[tag] || new Set()
        const helps = Array.isArray(p.help) ? p.help : [p.help]
        for (const h of helps) {
          if (!h) continue
          categories[tag].add(`${usedPrefix}${h}`)
        }
      }
    }

    const order = ['main','info','jadibot','serbot','settings','group','grupo','admin','owner','downloader','download','descargas','search','buscador','converter','convertidor','tools','herramientas','fun','juegos','game','games','rpg','gacha','sticker','stickers','nsfw','anime','efectos','effects','logos','audio','audios','maker','ai','ia','internet']
    const sortedTags = Object.keys(categories).sort((a,b)=>{
      const ia=order.indexOf(a), ib=order.indexOf(b)
      if (ia===-1 && ib===-1) return a.localeCompare(b)
      if (ia===-1) return 1
      if (ib===-1) return -1
      return ia-ib
    })

    let cmdBlocks = ''
    for (const tag of sortedTags) {
      const cmds = [...categories[tag]].sort((a,b)=>a.localeCompare(b))
      if (!cmds.length) continue
      cmdBlocks += `\n╭─·˚₊· ͟͟͞͞꒰➳ *「 ${tag.toUpperCase()} 」*\n`
      cmdBlocks += cmds.map(c => `┊⪩ ${c}`).join('\n')
      cmdBlocks += `\n╰──────────── ·\n`
    }

    const readMore = String.fromCharCode(8206).repeat(4001)
    const menu = `
╭━━━〔 *${botname}* 〕━━━╮
┃ 🎓 *Bot:* ${botname}
┃ 👤 *Usuario:* ${user}
┃ 👑 *Owner:* ${ownerFmt}
┃ 📆 *Fecha:* ${fecha}
┃ ⏰ *Hora:* ${hora}
┃ ⏱️ *Activo:* ${uptime}
┃ 👥 *Usuarios:* ${totalreg}
┃ 💬 *Chats:* ${chats}
┃ 🔌 *Plugins:* ${plugins.length}
┃ ⚙️ *Modo:* Público
┃ 🧩 *Versión:* ${pkg.version || '1.0.0'}
╰━━━━━━━━━━━━━━━━━━╯
${readMore}
*乂 LISTA DE COMANDOS - MENÚ COMPLETO 乂*
${cmdBlocks || '\n_No se encontraron comandos cargados._\n'}
╭━━━━━━━━━━━━━━━━━━╮
┃ *BOTCRAFT ACADEMY*
┃ WhatsApp Multi-Device Bot
┃ ${dev}
╰━━━━━━━━━━━━━━━━━━╯`.trim()

    const banner = fs.existsSync('./storage/img/catalogo.png')
      ? fs.readFileSync('./storage/img/catalogo.png')
      : fs.existsSync('./storage/img/miniurl.jpg')
        ? fs.readFileSync('./storage/img/miniurl.jpg')
        : null

    const mentionId = [m.sender]
    if (banner) {
      await conn.sendMessage(m.chat, {
        image: banner,
        caption: menu,
        contextInfo: { mentionedJid: mentionId }
      }, { quoted: m })
    } else {
      await conn.sendMessage(m.chat, { text: menu, mentions: mentionId }, { quoted: m })
    }
  } catch (e) {
    console.error(e)
    await m.reply(`*[ ℹ️ ] Ocurrió un error al enviar el menú de BOTCRAFT ACADEMY.*\n\n${e?.message || e}`)
  }
}

handler.help = ['menu']
handler.tags = ['main']
handler.command = ['menu','help','menú','allmenu','allmenú','menucompleto','comandos','commands']
handler.register = false
export default handler

function clockString(ms) {
  let h = isNaN(ms) ? '--' : Math.floor(ms / 3600000)
  let m = isNaN(ms) ? '--' : Math.floor(ms / 60000) % 60
  let s = isNaN(ms) ? '--' : Math.floor(ms / 1000) % 60
  return [h, m, s].map(v => v.toString().padStart(2, 0)).join(':')
}
