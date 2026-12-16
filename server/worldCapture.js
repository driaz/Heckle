import { Buffer } from 'node:buffer'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'

// Dev only. The server chooses the entire filename and never replaces a frame.
export default function worldCapture() {
  return {
    name: 'world-63-capture',
    apply: 'serve',
    configureServer(server) {
      const folder = join(server.config.root, 'shots')
      server.middlewares.use('/__world63/capture', async (req, res, next) => {
        if (req.method !== 'POST' || req.headers['content-type'] !== 'image/jpeg' ||
            req.headers['sec-fetch-site'] !== 'same-origin') {
          res.writeHead(403).end()
          return
        }
        try {
          const chunks = []
          let size = 0
          for await (const chunk of req) {
            size += chunk.length
            if (size > 8 * 1024 * 1024) return res.writeHead(413).end()
            chunks.push(chunk)
          }
          const jpeg = Buffer.concat(chunks)
          if (jpeg[0] !== 255 || jpeg[1] !== 216 || jpeg.at(-2) !== 255 || jpeg.at(-1) !== 217) {
            return res.writeHead(400).end()
          }
          const name = `b-${Date.now()}-${randomUUID().slice(0, 8)}.jpg`
          await mkdir(folder, { recursive: true })
          await writeFile(join(folder, name), jpeg, { flag: 'wx' })
          const stats = req.headers['x-world-stats']
          if (/^\d+ triangles, \d+ calls$/.test(stats)) {
            server.config.logger.info(`shots/${name} — ${stats}`)
          }
          res.writeHead(201, { 'Content-Type': 'text/plain' }).end(name)
        } catch (error) {
          next(error)
        }
      })
    },
  }
}
