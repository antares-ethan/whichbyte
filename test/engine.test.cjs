const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const { execFileSync, spawnSync } = require('node:child_process')
const vm = require('node:vm')
const W = require('../docs/engine.js')

const bytes = (...ns) => Uint8Array.from(ns)
const row = (value, ...ns) => ({ bytes: bytes(...ns), value })
const samples = name => fs.readFileSync('docs/samples/' + name + '.png')
const examples = [{ bytes: samples('coast'), value: 96 }, { bytes: samples('alpine'), value: 192 }]
const desert = samples('desert')
const cli = (...args) => spawnSync(process.execPath, ['whichbyte.cjs', ...args], { encoding: 'utf8' })

test('embedded samples are exactly the downloadable PNGs', () => {
  const source = fs.readFileSync('docs/samples.js', 'utf8')
  const artwork = vm.runInNewContext(source + '\nartwork')
  for (const [name, image] of Object.entries(artwork)) {
    assert.deepEqual(Buffer.from(image, 'base64'), samples(name))
  }
})

test('squares tie and rectangle rules out height without altering fit', () => {
  const report = W.fit(examples, 'u32be')
  assert.deepEqual(report.candidates.map(c => c.offset), [16, 20])
  const before = JSON.stringify(report)
  assert.deepEqual(report.candidates.map(c => W.read(c, desert, '513')), [
    { value: 513, status: 'match' }, { value: 173, status: 'rejected' }
  ])
  assert.equal(JSON.stringify(report), before)
  // Misaligned little-endian reads can overlap the next field's leading zeros.
  const [wrong] = W.fit(examples, 'u32le').candidates
  assert.equal(wrong.offset, 19)
  assert.equal(W.read(wrong, desert, 513).status, 'rejected')
  assert.equal(W.fit([row(258, 1, 2), row(515, 2, 3)], 'u16le').total, 0)
  assert.ok(W.fit(examples).total > 2)
})

test('unknown unaligned layout with unequal lengths and repeated negative labels', () => {
  const examples = [row(-101, 6, 155, 255, 1), row(-101, 9, 155, 255), row(1077, 9, 53, 4, 2, 1)]
  const report = W.fit(examples)
  assert.equal(report.range, 3)
  assert.deepEqual(report.candidates.map(c => [c.offset, c.type]), [[1, 'i16le']])
  const [c] = report.candidates
  assert.deepEqual(W.read(c, bytes(2, 0, 128)), { value: -32768, status: 'prediction' })
  assert.deepEqual(W.read(c, bytes(2, 1)), { status: 'short', needed: 3 })
  assert.equal(W.read(c, bytes(2, 255, 255), 65535).status, 'rejected')
})

test('contradictory labels, missing and short files', () => {
  assert.equal(W.fit([row(0, 9), row(1, 9)]).reason, 'missing')
  assert.equal(W.fit([row(0), row(1, 1)]).reason, 'short')
  assert.equal(W.fit([row(0, 0), row(1, 1)], 'u32be').reason, 'short')
  assert.equal(W.fit([row(0, 0), row(256, 0)], 'u8').reason, 'range')
  assert.equal(W.fit([row(-1, 255), row(1, 1)], 'u8').total, 0)
  assert.equal(W.fit([row(0.1, 0), row(1, 1)], 'i8').total, 0)
})

test('reject malformed input without coercion, injection or wrapping', () => {
  for (const bad of [null, undefined, NaN, Infinity, -Infinity, [], [2], false, {}, 2 ** 53,
    'NaN', '0xff', '1e999', '1e-999', '', ' ', '2x', '0\n', ' 5', '1'.repeat(80)])
    assert.throws(() => W.label(bad), /label/)
  assert.throws(() => W.fit([]), /count/)
  assert.throws(() => W.fit(Array(13).fill(row(1, 1))), /count/)
  assert.throws(() => W.fit([row(1, 1), row('1.0', 1)]), /distinct/)
  assert.throws(() => W.fit([{ value: 2, bytes: [2] }, row(1, 1)]), /bytes/)
  assert.throws(() => W.fit(examples, 'constructor'), /type/)
  assert.throws(() => W.snippet({ type: 'u8', offset: '1);' }, 'py'), /offset/)
  assert.throws(() => W.snippet({ type: 'u8', offset: 1 }, 'js', Infinity), /offset/)
})

test('binary32 rounds once and requires distinct representable values', () => {
  const c = { type: 'f32be', offset: 0 }
  const tenth = bytes(61, 204, 204, 205)
  assert.equal(W.read(c, tenth, '0.1').status, 'match')
  assert.equal(W.read(c, tenth, '0.100001').status, 'rejected')
  assert.equal(W.read(c, bytes(127, 192, 0, 0)).status, 'nonfinite')
  assert.equal(W.read(c, bytes(127, 128, 0, 0)).status, 'nonfinite')
  assert.equal(W.fit([row(0, 0, 0, 0, 0), row('1e-50', 0, 0, 0, 0)], c.type).total, 0)
  assert.equal(W.fit([{ bytes: tenth, value: '0.1' }, { bytes: tenth, value: '0.100000001' }], c.type).reason, 'range')
})

test('bounded repetitive scan preserves total and discloses truncation', () => {
  const examples = [0, 255].map(value => ({ bytes: new Uint8Array(90000).fill(value), value }))
  const r = W.fit(examples, 'u8')
  assert.equal(r.range, 65536)
  assert.equal(r.total, 65536)
  assert.equal(r.candidates.length, 128)
  assert.ok(r.limited && r.truncated)
  examples[0].bytes.fill(7, 0, 65536)
  assert.equal(W.fit(examples, 'u8').total, 0)
})

const kinds = {
  u8: ['UInt8', 255], i8: ['Int8', -128], u16: ['UInt16', 65535],
  i16: ['Int16', -32768], u32: ['UInt32', 4294967295],
  i32: ['Int32', -2147483648], f32: ['Float', -0.25], f64: ['Double', -0.125]
}
for (const [kind, [write, n]] of Object.entries(kinds)) {
  for (const order of kind.endsWith('8') ? [''] : ['LE', 'BE']) {
    const type = kind + order.toLowerCase()
    test(type + ' independent encoding, real JS and Python readers, bounds and window start', () => {
      const examples = [n, 23].map(value => {
        const bytes = Buffer.alloc(14, 0x77)
        bytes['write' + write + order](value, 5)
        return { bytes: bytes.subarray(2), value }
      })
      const c = W.fit(examples, type).candidates.find(c => c.offset === 3)
      assert.ok(c)
      const bytes = Buffer.concat([Buffer.from('abc'), examples[0].bytes])
      const js = W.snippet(c, 'js', 3)
      const read = new Function(js + '\nreturn readField')()
      assert.equal(read(bytes), n)
      assert.throws(() => read(bytes.subarray(0, 5 + c.width)), /too short/)
      const py = W.snippet(c, 'py', 3) + `
data = bytes.fromhex("${bytes.toString('hex')}")
assert read_field(data) == ${n}
try:
    read_field(data[:${5 + c.width}])
except ValueError:
    pass
else:
    raise AssertionError()
`
      execFileSync('python3', ['-c', py])
    })
  }
}

test('CLI JSON predicts and checks, errors on invalid labels, hides file names', () => {
  const args = ['--type', 'u32be', 'docs/samples/coast.png', '96', 'docs/samples/alpine.png',
    '192', '--test', 'docs/samples/desert.png']
  const prediction = cli(...args)
  assert.equal(prediction.status, 0)
  assert.doesNotMatch(prediction.stdout, /png/)
  assert.equal(JSON.parse(prediction.stdout).candidates[0].test.value, 513)
  assert.deepEqual(JSON.parse(cli(...args, '512').stdout).candidates.map(c => c.test.status), ['rejected', 'rejected'])
  assert.equal(cli(...args, 'NaN').status, 2)
  assert.equal(cli(...args, '').status, 2)
  assert.equal(cli(...args.slice(0, -1)).status, 2)
  assert.equal(cli('--help').status, 0)
})
