import mainMenu from './main-menu.js'
let handler = async (m, ctx) => mainMenu(m, ctx)
handler.help = ['menu']
handler.tags = ['main']
handler.command = ['menulogos','logos','menu3']
handler.register = false
export default handler
