const { readFile } = require('node:fs')
const { createServer } = require('node:http')
const { join } = require('node:path')
const types = {
  'index.html': 'text/html', 'style.css': 'text/css', 'mark.svg': 'image/svg+xml',
  'engine.js': 'text/javascript', 'samples.js': 'text/javascript', 'app.js': 'text/javascript',
  'social.png': 'image/png', 'samples/alpine.png': 'image/png',
  'samples/coast.png': 'image/png', 'samples/desert.png': 'image/png'
}
const server = createServer((req, res) => {
  const path = req.url.split('?')[0]
  const name = path.slice('/whichbyte/'.length) || 'index.html'
  const missing = () => res.writeHead(404).end()
  if (!path.startsWith('/whichbyte/') || !Object.hasOwn(types, name)) return missing()
  readFile(join(__dirname, '../docs', name), (err, data) => {
    if (err) return missing()
    res.writeHead(200, { 'Content-Type': types[name], 'Cache-Control': 'no-store' }).end(data)
  })
})
server.listen(0, '127.0.0.1', () => console.log(`http://127.0.0.1:${server.address().port}/whichbyte/`))
