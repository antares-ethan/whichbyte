#!/usr/bin/env node
'use strict'
const fs = require('node:fs')
const { limits, fit, read, types, label } = require('./docs/engine.js')

const usage = `node whichbyte.cjs [--type TYPE] FILE VALUE FILE VALUE ... [--test FILE [ACTUAL]]
Types: all (default), ${types.join(', ')}
Use 2–12 examples with different values. Only the first 65536 bytes per file
and first 128 matches are retained. JSON on stdout. Invalid input exits 2.`

function load(path) {
  if (!fs.statSync(path).isFile()) throw Error('file')
  const fd = fs.openSync(path, 'r')
  try {
    const size = fs.fstatSync(fd).size
    const bytes = Buffer.alloc(Math.min(size, limits.bytes))
    let pos = 0
    while (pos < bytes.length) {
      const n = fs.readSync(fd, bytes, pos, bytes.length - pos, pos)
      if (!n) throw Error('file')
      pos += n
    }
    return { bytes, size }
  } finally { fs.closeSync(fd) }
}
function main(args) {
  if (args.length === 1 && args[0] === '--help') return console.log(usage)
  const type = args[0] === '--type' ? args.splice(0, 2)[1] : 'all'
  const check = args.includes('--test') ? args.splice(args.indexOf('--test')) : []
  if (!type || args.length % 2 || args.length < 4 || args.length > limits.examples * 2 ||
      check.length === 1 || check.length > 3) throw Error('usage')
  const examples = []
  while (args.length) examples.push({ ...load(args.shift()), value: args.shift() })
  const report = fit(examples, type)
  if (check.length) {
    const { bytes, size } = load(check[1])
    const actual = check.length === 3 ? label(check[2]) : undefined
    report.test = { actual, size, truncated: size > bytes.length }
    for (const c of report.candidates) c.test = read(c, bytes, actual)
  }
  console.log(JSON.stringify(report, null, 2))
}
try { main(process.argv.slice(2)) }
catch (error) {
  console.error(JSON.stringify({ error: error.code || error.message, usage }))
  process.exitCode = 2
}
