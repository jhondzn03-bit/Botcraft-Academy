import fetch from 'node-fetch'
let handler = async (m, { conn }) => {
  const fkontak = { key: { participants: '0@s.whatsapp.net', remoteJid: 'status@broadcast', fromMe: false, id: 'Halo' }, message: { contactMessage: { vcard: `BEGIN:VCARD\nVERSION:3.0\nN:Sy;Bot;;;\nFN:y\nitem1.TEL;waid=${m.sender.split('@')[0]}:${m.sender.split('@')[0]}\nitem1.X-ABLabel:Ponsel\nEND:VCARD` } }, participant: '0@s.whatsapp.net' }
  const who = m.sender
  const name = await conn.getName(who)
  const edtr = `@${m.sender.split('@')[0]}`
  const ownerNum = '50375638328'
  const vcard = `BEGIN:VCARD\nVERSION:3.0\nN:;BOTCRAFT ACADEMY;;;\nFN:BOTCRAFT ACADEMY\nORG:BOTCRAFT ACADEMY\nTITLE:Owner\nitem1.TEL;waid=${ownerNum}:+503 7563-8328\nitem1.X-ABLabel:📞 WhatsApp Owner\nitem2.URL:https://github.com/jhondzn03-bit/Botcraft-Academy\nitem2.X-ABLabel:💬 GitHub\nitem3.ADR:;;El Salvador;;;;\nitem3.X-ABLabel:📍 Ubicación\nEND:VCARD`
  const tag_own = await conn.sendMessage(m.chat, { contacts: { displayName: 'BOTCRAFT ACADEMY', contacts: [{ vcard }] } }, { quoted: fkontak })
  const caption = `*[ 🎓 ] Hola ${edtr}, este es el contacto oficial del owner de BOTCRAFT ACADEMY.*`
  await conn.reply(m.chat, caption, tag_own, { mentions: conn.parseMention(caption) })
}
handler.help = ['owner', 'creator']
handler.tags = ['info']
handler.command = /^(owner|propietario|creator|creador|dueño)$/i
export default handler
