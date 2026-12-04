import express from 'express'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

export default async function startServer(conn, PORT = process.env.PORT || 3000) {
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

  const server = app.listen(PORT, () => {
    console.log(`[BOTCRAFT ACADEMY] Panel de vinculación: http://localhost:${PORT}`)
  })
  global.__pairingServerStarted = server
  return server
}
