// Classic script for file://, CommonJS for the CLI. No file or UI dependencies.
const WhichByte = (() => {
  'use strict'
  const limits = Object.freeze({ bytes: 65536, examples: 12, results: 128 })
  const formats = {}
  for (const [kind, code] of Object.entries({
    Uint8: 'B', Int8: 'b', Uint16: 'H', Int16: 'h',
    Uint32: 'I', Int32: 'i', Float32: 'f', Float64: 'd'
  })) {
    const width = parseInt(kind.match(/\d+/)[0], 10) / 8
    for (const endian of width === 1 ? [''] : ['be', 'le']) {
      const type = kind[0].toLowerCase() + width * 8 + endian
      formats[type] = { type, width, endian: endian || null, kind, code }
    }
  }
  const types = Object.freeze(Object.keys(formats))
  function fail(reason) { throw new Error(reason) }
  function label(input) {
    if (typeof input === 'string') {
      if (input.length > 64 || !/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(input))
        fail('label')
      const n = Number(input)
      if (n === 0 && /[1-9]/.test(input.split(/e/i)[0])) fail('label')
      input = n
    }
    if (!Number.isFinite(input) || (Number.isInteger(input) && !Number.isSafeInteger(input)))
      fail('label')
    return input
  }
  function view(bytes) {
    if (!(bytes instanceof Uint8Array)) fail('bytes')
    return new DataView(bytes.buffer, bytes.byteOffset, Math.min(bytes.length, limits.bytes))
  }
  function format(type) {
    if (!types.includes(type)) fail('type')
    return formats[type]
  }
  function expected(type, n) {
    if (type.startsWith('f32')) {
      const f = Math.fround(n)
      return Number.isFinite(f) && (n === 0 || f !== 0) ? f : null
    }
    if (type.startsWith('f64')) return n
    const signed = type.startsWith('i')
    const bound = 2 ** (formats[type].width * 8 - Number(signed))
    return Number.isInteger(n) && n >= (signed ? -bound : 0) && n < bound ? n : null
  }
  function reader({ type, offset }) {
    const spec = format(type)
    if (!Number.isInteger(offset) || offset < 0 || offset + spec.width > limits.bytes)
      fail('offset')
    return spec
  }
  function hex(n) { return '0x' + n.toString(16).toUpperCase().padStart(2, '0') }
  function read(candidate, bytes, actual = undefined) {
    const { offset, type } = candidate
    const { width, kind, endian } = reader(candidate)
    const data = view(bytes)
    const target = actual === undefined ? undefined : expected(type, label(actual))
    if (offset + width > data.byteLength) return { status: 'short', needed: offset + width }
    const value = data['get' + kind](offset, endian === 'le')
    if (!Number.isFinite(value)) return { status: 'nonfinite' }
    return { value, status: actual === undefined ? 'prediction' : value === target ? 'match' : 'rejected' }
  }

  // Suspend at regular intervals so the browser can render and cancel between slices.
  function* scan(examples, filter = 'all') {
    if (!Array.isArray(examples) || examples.length < 2 || examples.length > limits.examples)
      fail('count')
    const labels = examples.map(row => label(row.value))
    if (new Set(labels).size < 2) fail('distinct')
    const views = examples.map(row => view(row.bytes))
    const range = Math.min(...views.map(v => v.byteLength))
    const plans = []
    for (const type of filter === 'all' ? types : [filter]) {
      const { width, kind, endian } = format(type)
      const targets = labels.map(n => expected(type, n))
      if (targets.includes(null) || new Set(targets).size < 2) continue
      const get = DataView.prototype['get' + kind]
      plans.push({ type, width, endian, targets, get })
    }
    const candidates = []
    let total = 0
    for (let offset = 0; offset < range; offset++) {
      if (offset && offset % 2048 === 0) yield offset
      search: for (const { type, width, endian, targets, get } of plans) {
        if (offset + width > range) continue
        for (let i = 0; i < views.length; i++) {
          if (get.call(views[i], offset, endian === 'le') !== targets[i]) continue search
        }
        total++
        if (total <= limits.results)
          candidates.push({ offset, hex: hex(offset), width, endian, type, values: targets })
      }
    }
    const reason = total ? null : !plans.length ? 'range' :
      plans.every(p => p.width > range) ? 'short' : 'missing'
    return { filter, labels, range, truncated: examples.some(r => r.bytes.length > limits.bytes ||
      r.size > limits.bytes), total, limited: total > candidates.length, candidates, reason }
  }
  function fit(...args) {
    const iterator = scan(...args)
    let step
    do { step = iterator.next() } while (!step.done)
    return step.value
  }

  function snippet(candidate, language, base = 0) {
    const { kind, width, code, endian } = reader(candidate)
    if (!Number.isInteger(base) || base < 0 || base > 4294967295) fail('offset')
    const offset = base + candidate.offset
    const end = offset + width
    if (language === 'py') return [
      'import math, struct', '',
      'def read_field(data):',
      '    if not isinstance(data, (bytes, bytearray)):',
      '        raise TypeError("expected bytes")',
      '    if len(data) < ' + end + ':',
      '        raise ValueError("file too short")',
      '    value = struct.unpack_from("' + (endian === 'le' ? '<' : '>') + code + '", data, ' + offset + ')[0]',
      '    if not math.isfinite(value):',
      '        raise ValueError("non-finite field")',
      '    return value', ''
    ].join('\n')
    if (language !== 'js') fail('language')
    return [
      'function readField(bytes) {',
      '  if (!(bytes instanceof Uint8Array)) throw new TypeError("expected Uint8Array")',
      '  if (bytes.byteLength < ' + end + ') throw new RangeError("file too short")',
      '  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)',
      '  const value = data.get' + kind + '(' + offset + (endian ? ', ' + (endian === 'le') : '') + ')',
      '  if (!Number.isFinite(value)) throw new RangeError("non-finite field")',
      '  return value',
      '}', ''
    ].join('\n')
  }
  return Object.freeze({ limits, types, label, read, scan, fit, snippet, hex })
})()
if (typeof module !== 'undefined') module.exports = WhichByte
