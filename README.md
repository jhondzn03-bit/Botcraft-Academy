<h1 align="center">🎓 BOTCRAFT ACADEMY</h1>
<p align="center"><b>Botcraft Academy MD - WhatsApp Multi-Device Bot</b></p>

<p align="center">
  Bot de WhatsApp Multi-Device basado en <a href="https://github.com/WhiskeySockets/Baileys">Baileys</a>, fusionando la base de <b>BOTCRAFT ACADEMY-MD</b> con funciones compatibles de <b>Takeshi Bot</b>, bajo una identidad renovada: <b>BOTCRAFT ACADEMY</b>.
</p>

## ✨ Características

- ✅ Conexión por **QR** y por **código de vinculación (pairing code)**.
- ✅ **Reconexión automática** ante caídas de conexión.
- ✅ Sistema **multidispositivo** (WhatsApp Multi-Device).
- ✅ Sistema de **plugins/comandos** modular.
- ✅ **Permisos** por rol: owner, admin, grupo, privado, premium, registro, etc.
- ✅ Menú completo en **un solo mensaje con banner**.
- ✅ Funciones heredadas de BOTCRAFT ACADEMY-MD y compatibles integradas de Takeshi.
- ✅ Gestión de sesión, limpieza de temporales y soporte Jadibot/Subbot (base BOTCRAFT ACADEMY).

## 📋 Requisitos

- Node.js **18+** (recomendado 20+ / 22+)
- npm
- Git
- FFmpeg (recomendado para stickers/audio/video)
- Conexión a Internet

## 🚀 Instalación

```bash
git clone https://github.com/jhondzn03-bit/Botcraft-Academy.git
cd Botcraft-Academy
npm install
```

## ▶️ Iniciar el bot

```bash
npm start
```

También puedes usar:

```bash
npm run qr
npm run code
```

## 🔐 Conexión (QR / Código de vinculación)

1. Ejecuta `npm start`.
2. El sistema pedirá el método de vinculación:
   - **Opción 1:** Código QR (escanéalo desde WhatsApp > Dispositivos vinculados).
   - **Opción 2:** Código de 8 dígitos (pairing code). Ingresa tu número con código de país.
3. Una vez conectado, la sesión se guarda en `BotcraftSession/`.
4. Si la conexión se cae, el bot intenta **reconectarse automáticamente**.

## ⚙️ Configuración

Edita `config.js`:

- `global.owner`: número(s) owner con formato internacional sin `+` en el array.
- `global.botname`, `global.packname`, `global.author`, etc.
- `global.group` / `global.canal`: enlaces informativos.

**Owner configurado:** `+503 7563-8328`

## 📁 Estructura del proyecto

```text
.
├── config.js              # Configuración global
├── handler.js             # Router de mensajes/comandos/permisos
├── index.js               # Bootstrap / cluster
├── main.js                # Conexión Baileys, QR/code, reconexión, carga de plugins
├── plugins/               # Comandos y funciones (sistema de plugins)
├── lib/                   # Librerías internas
├── storage/               # Assets (banner/imagenes)
├── BotcraftSession/       # Sesión principal (se genera al conectar)
├── BotcraftJadiBot/       # Sesiones subbots/jadibot
└── package.json
```

## 🧪 Pruebas realizadas

En este entorno se validó:
- Comprobación de sintaxis con `node --check` en archivos core y plugins.
- Verificación de carga del menú unificado con banner.
- Revisión de configuración de owner/identidad.

> ⚠️ **Nota honesta:** No se pudo realizar prueba end-to-end completa en WhatsApp real dentro de este entorno (sin vinculación/cuenta activa en esta sesión). Tampoco se probaron todos los comandos externos que dependen de APIs de terceros, FFmpeg, red o servicios caídos. El código fue revisado y validado por sintaxis/estructura.

## 🧾 Créditos y licencias

Este proyecto conserva atribuciones y licencias originales:

- **BOTCRAFT ACADEMY-MD / BOTCRAFT ACADEMYBot-MD** - Base principal y plugins.  
  Repo: https://github.com/CrxstianEscobar/BOTCRAFT ACADEMYBot-MD  
  Licencia declarada en su `package.json`: MIT.
- **Takeshi Bot** - Funciones/ideas compatibles integradas y referencia estructural.  
  Repo: https://github.com/guiireal/takeshi-bot  
  Licencia: GPL-3.0 (ver `LICENSE.takeshi`).

Consulta también `CREDITS.md` y los archivos de licencia incluidos.

## ⚠️ Aviso legal

Este proyecto no está afiliado a WhatsApp ni a Meta. WhatsApp es una marca registrada de WhatsApp LLC. Úsalo bajo tu responsabilidad y respeta los términos de servicio de WhatsApp y la legislación vigente.

## 👑 Owner

- **BOTCRAFT ACADEMY**
- WhatsApp: `+503 7563-8328`
- GitHub: https://github.com/jhondzn03-bit/Botcraft-Academy
