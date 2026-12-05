import express from 'express'
import fs from 'fs'
import path from 'path'
import chalk from 'chalk'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

export default async function startServer(conn, port = process.env.PORT || process.env.SERVER_PORT || 3000) {
  const PORT = Number(port?.port || port) || 3000
  const app = global.__pairingApp || express()
  global.__pairingApp = app
  if (global.__pairingServerStarted) return global.__pairingServerStarted

  app.use(express.json())

  app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'pairing.html'))
  })

  app.get('/api/pairing/status', (req, res) => {
    try {
      const api = global.pairingApi
      const status = api?.getStatus ? api.getStatus() : { status: 'idle', message: 'Iniciando...', number: '', code: '', updatedAt: Date.now() }
      res.json({ ok: true, ...status, brand: 'BOTCRAFT ACADEMY' })
    } catch (e) {
      res.status(500).json({ ok: false, error: e?.message || String(e) })
    }
  })

  app.post('/api/pairing/code', async (req, res) => {
    try {
      const number = String(req.body?.number || '').replace(/\D/g, '')
      if (!number || number.length < 8) return res.status(400).json({ ok: false, error: 'Número inválido. Ingresa el número con prefijo internacional.' })
      if (!global.pairingApi?.requestCode) return res.status(503).json({ ok: false, error: 'El sistema de vinculación aún no está listo. Espera unos segundos.' })
      const result = await global.pairingApi.requestCode(number)
      res.json(result)
    } catch (e) {
      res.status(500).json({ ok: false, error: e?.message || String(e) })
    }
  })

  app.post('/api/pairing/regenerate', async (req, res) => {
    try {
      const number = String(req.body?.number || '').replace(/\D/g, '')
      if (!global.pairingApi?.regenerate) return res.status(503).json({ ok: false, error: 'El sistema de vinculación aún no está listo.' })
      const result = await global.pairingApi.regenerate(number)
      res.json(result)
    } catch (e) {
      res.status(500).json({ ok: false, error: e?.message || String(e) })
    }
  })

  app.get('/pairing', (req, res) => res.redirect('/'))

  const listen = (port, triesLeft = 5) => new Promise((resolve) => {
    const server = app.listen(port, '0.0.0.0', () => {
      console.log('')
      console.log(chalk.green('════════════════════════════════════════════'))
      console.log(chalk.green('  BOTCRAFT ACADEMY - PANEL DE VINCULACIÓN'))
      console.log(chalk.green(`  Abre en tu navegador: http://localhost:${port}`))
      console.log(chalk.green('════════════════════════════════════════════'))
      console.log('')
      global.__pairingServerStarted = server
      resolve(server)
    })
    server.on('error', (e) => {
      if (e?.code === 'EADDRINUSE' && triesLeft > 0) {
        console.log(chalk.yellow(`[BOTCRAFT ACADEMY] Puerto ${port} ocupado, probando ${port + 1}...`))
        try { server.close() } catch {}
        setTimeout(() => resolve(listen(port + 1, triesLeft - 1)), 200)
      } else {
        console.log(chalk.yellow('[BOTCRAFT ACADEMY] No se pudo iniciar panel:', e?.message || e))
        resolve(null)
      }
    })
  })
  return await listen(PORT)
}
