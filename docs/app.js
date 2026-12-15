'use strict'
const W = WhichByte
const $ = selector => document.querySelector(selector)
const site = 'https://antares-ethan.github.io/whichbyte/'
const repo = 'https://github.com/antares-ethan/whichbyte'
let zh = false
const t = (en, cn) => zh ? cn : en
const esc = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const paths = {
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  out: 'M6 18 18 6M6 6h12v12',
  lock: 'M7 10V7a5 5 0 0 1 10 0v3M5 10h14v11H5zM12 14v3',
  down: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  up: 'M12 15V3m-5 5 5-5 5 5M4 15v5h16v-5',
  check: 'm4 12 5 5L20 6',
  close: 'M6 6l12 12M6 18 18 6',
  code: 'm7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
  reset: 'M4 5v6h6M4 11a8 8 0 1 1 2 7',
  dice: 'M3 3h18v18H3zM8 8h.5M16 8h.5M12 12h.5M8 16h.5M16 16h.5',
  copy: 'M8 8h12v13H8zM4 16V3h12'
}
function icon(id) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[id]}"/></svg>`
}
const button = (id, text, cls = '', disabled = false) =>
  `<button type="button" ${disabled ? 'disabled' : ''} data-action="${id}" class="${cls}">${text}</button>`
const github = `<a href="${repo}" target="_blank" rel="noopener noreferrer">GitHub ${icon('out')}</a>`
const byte = n => n.toString(16).padStart(2, '0').toUpperCase()
const raw = (row, c) => row.bytes.slice(c.offset, c.offset + c.width)
function strip(row, c) {
  return `<code class="bytes">${Array.from(raw(row, c), n => `<span>${byte(n)}</span>`).join('')}</code>`
}
function png(name, value, height = value) {
  const bytes = Uint8Array.from(atob(artwork[name]), ch => ch.charCodeAt(0))
  return { name: name + '.png', bytes, value, height, url: 'data:image/png;base64,' + artwork[name] }
}
function puzzle(seed) {
  // Place two independent fields in disjoint ranges, varying their order.
  const rand = max => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return (seed >>> 8) % max
  }
  const offsets = [3 + rand(39), 50 + rand(41)]
  if (rand(2)) offsets.reverse()
  return [320 + rand(60), 1088 + rand(60), 2624 + rand(60)].map((value, i) => {
    const bytes = Uint8Array.from({ length: 96 }, () => 128 + rand(128))
    const view = new DataView(bytes.buffer)
    view.setUint16(offsets[0], value, true)
    view.setUint16(offsets[1], i === 2 ? value - 90 : value, true)
    return { value, name: 'log-' + (i + 1) + '.bin', bytes }
  })
}
function fresh() {
  return { base: '0', rows: [], test: null, expected: '', report: null, selected: 0, filter: 'all',
    error: '', busy: false, checked: false }
}
let own = fresh(), seed, custom, demo, revealed, epoch = 0
function route() {
  const match = /^#puzzle=(0|[1-9]\d{0,8})$/.exec(location.hash)
  seed = match ? Number(match[1]) : null
  custom = location.hash === '#files'
  revealed = false
  if (!custom) {
    const [one, two, test] = match ? puzzle(seed) :
      [png('coast', 96), png('alpine', 192), png('desert', 513, 173)]
    const rows = [one, two]
    demo = { rows, test, report: W.fit(rows, match ? 'u16le' : 'u32be') }
  }
  draw()
  window.scrollTo(0, 0)
}
function draw() {
  document.documentElement.lang = zh ? 'zh-CN' : 'en'
  $('.skip').textContent = t('Skip to lab', '跳到实验区')
  $('header').innerHTML = `<div class="wrap bar">
    <a href="#png" class="brand"><img src="mark.svg" width="36" height="32" alt="">WhichByte</a>
    <span class="local">${icon('lock')} ${t('Local binary lab', '本地二进制实验室')}</span>
    <nav>${button('lang', t('中文', 'English'), 'plain')}${github}
    <a class="btn" href="${custom ? '#png' : '#files'}">${custom ?
      t('PNG demo', 'PNG 示例') : icon('up') + t('Use my files', '使用我的文件')}</a></nav></div>`
  $('footer').innerHTML = `<div class="wrap foot"><span>${icon('lock')}
    ${t('Files stay on this device.', '文件仅在本机处理。')}</span>
    ${button('help', t('How it works', '工作原理'), 'plain')}${github}</div>`
  $('#lab').innerHTML = '<section class="lab">' + (custom ? workspace() : experiment()) + '</section>'
}
function sample(row) {
  const name = t('Download ', '下载 ') + row.name
  const visual = row.url ? `<img src="${row.url}" alt="">` :
    `<code class="binary">${Array.from(row.bytes.slice(0, 12), byte).join(' ')}</code>`
  return `<a download="${row.name}" href="${row.url || 'data:application/octet-stream;base64,' +
    btoa(String.fromCharCode(...row.bytes))}" class="sample" aria-label="${name}" title="${name}">
    ${visual}<span><b>${row.name} ${icon('down')}</b>
    <small>${row.url ? `${row.value} × ${row.height} px` : `${row.value} m`}</small></span></a>`
}
function experiment() {
  const mystery = seed !== null
  const { rows, test, report } = demo
  const results = revealed ? report.candidates.map(c => W.read(c, test.bytes, test.value)) : []
  const win = results.findIndex(r => r.status === 'match')
  const fail = results.findIndex(r => r.status === 'rejected')
  const title = mystery ? t('Which bytes store the <em>altitude</em>?', '哪几个字节存储了<em>海拔</em>？') :
    t('Which bytes store a PNG’s <em>width</em>?', '哪几个字节存储了 PNG 的<em>宽度</em>？')
  const spec = mystery ? t('uint16 · little-endian', 'uint16 · 小端序') :
    t('uint32 · big-endian', 'uint32 · 大端序')
  const state = i => !revealed ? '' : i === win ? 'win' : 'fail'
  const offsets = report.candidates.map((c, i) =>
    `<div class="offset ${state(i)}"><span>${t('Offset', '偏移')} <b>${c.hex}</b></span>${c.offset} ${t('bytes', '字节')}</div>`).join('')
  const line = (row, testLine = false) => `<div class="line ${testLine ? 'trial' : ''}">
    ${sample(row)}
    ${report.candidates.map((c, i) =>
      `<div class="reading ${state(i)}">${strip(row, c)}${icon('arrow')}<strong>${
        testLine ? results[i].value : W.read(c, row.bytes).value}</strong>
      ${testLine ? icon(i === win ? 'check' : 'close') : ''}</div>`).join('')}</div>`
  const note = mystery ? t('Two sensor logs have matching altitude and depth. A third separates them.',
    '前两份记录的海拔和深度相同。第三份可以区分它们。') :
    t('Two square images give the same answer at two offsets. A rectangle can tell them apart.',
      '两张正方形图片在两个位置读出相同的值。用长方形图片就能区分它们。')
  return `<div class="intro">
    <div class="eyebrow"><a href="#png" ${mystery ? '' : 'aria-current="page"'}>${t('PNG width', 'PNG 宽度')}</a>
      <a href="${mystery ? '#puzzle=' + seed : '#puzzle=' + Math.floor(Math.random() * 1e9)}"
        ${mystery ? 'aria-current="page"' : ''}>${icon('dice')}${t('Mystery file', '神秘文件')}</a></div>
    <h1>${title}</h1><p>${note}</p>
    ${mystery ? `<div class="actions"><code>#${seed}</code>${button('share', icon('copy') + t('Copy challenge link', '复制挑战链接'), 'plain')}
      ${button('new', icon('reset') + t('New puzzle', '换一题'), 'plain')}</div>` : ''}</div>
    <div role="region" class="instrument ${revealed ? 'done' : ''}" aria-label="${t('Reader comparison', '读取结果对比')}">
      <div class="line heads"><div>${t('Known files', '已知文件')}</div>${offsets}</div>
      ${rows.map(r => line(r)).join('')}
      ${revealed ? line(test, true) : `<div class="line next">${sample(test)}
        <div class="prompt"><b>${mystery ? t('Try a third reading', '测试第三份记录') : t('Try a rectangle', '测试长方形图片')}</b>
        <span>${t('Test both offsets on a new file.', '用新文件测试两个偏移。')}</span></div>
        ${button('test', t('Test ', '测试 ') + test.name + icon('arrow'), 'primary')}</div>`}
    </div>
    ${revealed ? `<div class="verdict" tabindex="-1" role="status">
    <div><b>${report.candidates[win].hex} ${t('matches', '匹配')} · ${test.value} ${mystery ? 'm' : 'px'}</b>
    <p>${report.candidates[fail].hex} ${mystery ? t('reads depth', '读出的是深度') : t('reads height', '读出的是高度')}
    (${results[fail].value}). ${t('Only one of these two readers fits all three files.', '两个候选中只有一个符合全部三个文件。')}</p></div>
    <div class="actions">${button('reset', icon('reset') + t('Reset', '重置'), 'plain')}
    ${button('export', icon('code') + t('Export reader', '导出读取代码'), 'primary')}</div></div>` : ''}
    <div class="meta"><span>${spec} · ${mystery ? 2 : 4} ${t('bytes', '字节')}</span>
    <a href="#files">${t('Try all types with your files', '用自己的文件测试全部类型')} ${icon('arrow')}</a></div>`
}

function describe(c) {
  return `${W.hex(c.offset + own.start)} (${c.offset + own.start}) · ${c.type} · ${c.width} ${t('B', '字节')}` +
    (c.endian ? ' · ' + (c.endian === 'le' ? t('little-endian', '小端序') : t('big-endian', '大端序')) : '')
}
function advice(candidates) {
  const widths = new Set(candidates.map(c => c.width))
  if (widths.size > 1 && widths.has(1)) return t('Try a value above 255 to rule out one-byte fields.', '尝试大于 255 的值，排除单字节字段。')
  if (widths.size > 1 && widths.has(2)) return t('Try a value above 65535 to rule out two-byte fields.', '尝试大于 65535 的值，排除双字节字段。')
  if (candidates.some(c => c.type[0] === 'i') && candidates.some(c => c.type[0] === 'u'))
    return t('Try a negative value if possible to distinguish signed reads.', '如果可行，用负值区分有符号读取。')
  if (candidates.length > 1) return t('Vary this value independently of related fields. Try a different byte pattern.', '单独改变目标值，保持相关字段不变，尝试不同的字节组合。')
  return t('Test a different value on another file to check for coincidence.', '用另一个取值不同的文件排除巧合。')
}
function output() {
  const { report, test, selected, expected, checked, start } = own
  if (!report) return ''
  const { total, candidates, limited, range, truncated, reason } = report
  const count = limited ? `${candidates.length} / ${total}` : total
  const summary = `<h2>${t('Training matches', '训练样本匹配数')} · ${count}</h2>
    <p>${t('Common window', '共同扫描区间')} [${start}, ${start + range}) · ${range} B
    ${truncated ? t(' · Input clipped to 64 KiB', ' · 已截取 64 KiB') : ''}
    ${limited ? t(' · Only the first 128 are listed and tested. Narrow the type or shift the start.', ' · 仅列出并测试前 128 项，请缩小类型范围或调整起点。') : ''}</p>`
  if (!total) return summary + `<p>${errors()[reason]}</p>`
  const c = candidates[selected]
  const tests = test ? candidates.map(item => W.read(item, test.bytes, checked ? expected : undefined)) : []
  const status = {
    short: t('Too short', '长度不足'), nonfinite: t('Non-finite', '非有限数'),
    match: t('Match', '匹配'), rejected: t('Rejected', '不匹配'), prediction: t('Prediction', '预测')
  }
  const remaining = checked ? candidates.filter((_, i) => tests[i].status === 'match') : candidates
  const testResult = item => `${status[item.status]} ${item.value ?? (item.needed ? t(' · need ', ' · 至少需要 ') + (item.needed + start) + ' B' : '')}`
  const blocked = test && !['prediction', 'match'].includes(tests[selected].status)
  function option(item, i) {
    const entry = W.hex(start + item.offset) + ' · ' + item.type
    if (!test) return entry
    const result = tests[i]
    const verdict = checked ? (result.status === 'match' ? '✓ ' : '× ') : ''
    return entry + ' · ' + verdict + (result.value ?? status[result.status])
  }
  return summary + `
    ${checked ? `<h3 class="${remaining.length ? '' : 'negative'}" role="status">
      ${t('Test file matches', '测试文件匹配数')} · ${remaining.length} / ${candidates.length}</h3>` : ''}
    <div class="choices">
    <label>${t('Select a reader', '选择读取方式')}
    <select id="select">${candidates.map((item, i) =>
      `<option value="${i}" ${i === selected ? 'selected' : ''}>${option(item, i)}</option>`).join('')}</select></label>
    ${button('export', icon('code') + t('Export reader', '导出读取代码'), '', blocked)}</div>
    <div class="detail ${blocked ? 'negative' : ''}">${describe(c)}${test ? ' · ' + testResult(tests[selected]) : ''}</div>
    ${own.rows.map((row, i) => `<div class="observation"><bdi>${i + 1}. ${esc(row.file.name)}</bdi>${strip(row, c)}
      <strong>${c.values[i]}</strong></div>`).join('')}
    ${test ? `<div class="observation trial"><bdi>${esc(test.file.name)}</bdi>${strip(test, c)}
      <strong>${testResult(tests[selected])}</strong></div>
      <div class="actions">
      <label>${t('Actual value', '真实值')} <input id="expected" autocomplete="off" maxlength="64" value="${esc(expected)}"></label>
      ${button('check', t('Check all listed readers', '验证列出的全部候选'), 'primary')}</div>` : ''}
    <p>${remaining.length ? advice(remaining) : t('Check the actual value, file length and layout. Try another window.', '核实真实值、长度和布局，或调整扫描区间。')}</p>`
}
function errors() {
  return {
    label: t('Enter a finite decimal for every value. Avoid unsafe integers.', '请输入有限十进制数，避免超出安全整数范围。'),
    count: t('Choose 2–12 examples and at most one test file.', '请选择 2 到 12 个示例和最多一个测试文件。'),
    distinct: t('Use at least two different values.', '至少输入两个不同的值。'),
    range: t('The type cannot represent distinct labels. Try all types.', '该类型无法区分这些值。请尝试全部类型。'),
    missing: t('No match in this window. Check labels and layout, shift the start or try all types.', '此区间内未找到匹配。请检查标签、布局，调整起点或尝试全部类型。'),
    short: t('Too few bytes. Try a longer file, earlier start or narrower type.', '字节不足，请用更长的文件、提前起点或尝试更窄的类型。'),
    start: t('Use a decimal byte offset from 0 to 4294967295.', '请输入 0 到 4294967295 之间的十进制字节偏移。'),
    png: t('Each example needs a PNG header with a valid IHDR checksum.', '每个示例都需要 PNG 文件头和有效的 IHDR 校验码。'),
    file: t('Could not read this file. Choose it again.', '无法读取文件，请重新选择。')
  }
}
function workspace() {
  const { rows, test, filter, busy } = own
  const pick = (id, label, subtitle) => `<button class="drop" data-action="${id}">
    ${icon('up')}<b>${label}</b><span>${subtitle}</span></button><input id="${id}" type="file" hidden ${id === 'add' ? 'multiple' : ''}>`
  const remove = id => button('remove-' + id, t('Remove', '移除'), 'plain')
  return `<div class="intro"><h1>${t('Find a field in <em>your files</em>', '在<em>你的文件</em>中定位字段')}</h1>
    <p>${t('Choose files with the same layout. Enter the number you know for each one.', '请选择布局相同的文件，分别输入已知的数字。')}</p></div>
    <div class="work">
    <div class="actions">${button('clear', t('Clear all', '全部清空'), 'plain')}
      ${button('load', t('Load sample PNGs', '载入 PNG 示例'), 'plain')}</div>
    <fieldset ${busy ? 'disabled' : ''}>
    ${pick('add', t('Drop or choose examples', '拖入或选择示例文件'), t('2–12 files · at least two different values', '2 到 12 个文件 · 至少两个不同值'))}
    ${rows.map((r, i) => `<div class="file"><label><bdi>${i + 1}. ${esc(r.file.name)}</bdi>
      <span>${t('Known value', '已知值')} <input autocomplete="off" maxlength="64" data-row="${i}" value="${esc(r.value)}"></span></label>${remove(i)}</div>`).join('')}
    ${rows.length ? button('png', t('Fill values from PNG widths', '从 PNG 宽度填充值'), 'plain') : ''}
    ${test ? `<div class="file"><bdi>${t('Test file', '测试文件')} · ${esc(test.file.name)}</bdi>${remove('test')}</div>` :
      pick('unseen', t('Drop or choose a test file', '拖入或选择测试文件'), t('Optional · excluded from fitting', '可选 · 不参与拟合'))}
    <div class="choices">
      <label>${t('Number type', '数值类型')}
      <select id="filter">${['all', ...W.types].map(type =>
        `<option value="${type}" ${filter === type ? 'selected' : ''}>${type === 'all' ? t('All types', '全部类型') : type}</option>`).join('')}</select></label>
      <label>${t('Start byte', '起始字节')} <input id="start" inputmode="numeric" maxlength="10" value="${esc(own.base)}"></label>
      ${button('find', t('Find readers', '查找读取方式') + icon('arrow'), 'primary')}</div>
      <small>${t('Up to 64 KiB per file from this offset · first 128 matches · no uploads', '从起点开始每个文件最多扫描 64 KiB · 展示前 128 项 · 无需上传')}</small>
    </fieldset>
    <p id="error" role="alert">${busy ? t('Reading…', '读取中…') : errors()[own.error] || ''}</p>
    <div id="output" tabindex="-1">${output()}</div></div>`
}

function pngWidth(bytes) {
  const header = '89504E470D0A1A0A0000000D49484452'
  if (bytes.length < 33 || Array.from(bytes.slice(0, 16), byte).join('') !== header) throw Error('png')
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length)
  let crc = -1
  for (const n of bytes.slice(12, 29)) {
    crc ^= n
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0)
  }
  const width = view.getUint32(16)
  if ((~crc >>> 0) !== view.getUint32(29) || !width || width > 2147483647) throw Error('png')
  return String(width)
}
function invalidate() {
  epoch++
  own.report = null
  own.checked = false
  own.busy = false
  own.error = ''
  own.selected = 0
  $('#output').replaceChildren()
  $('#error').textContent = ''
}
function add(files, unseen) {
  if (!files.length || own.busy) return
  invalidate()
  if (unseen ? files.length !== 1 : own.rows.length + files.length > W.limits.examples)
    own.error = 'count'
  else if (unseen) {
    own.test = { file: files[0] }
    own.expected = ''
  } else for (const file of files) own.rows.push({ file, value: '' })
  draw()
}
async function analyze(fill) {
  invalidate()
  const ticket = epoch
  const state = own
  state.busy = true
  draw()
  try {
    if (!fill && (!/^\d{1,10}$/.test(state.base) || Number(state.base) > 4294967295)) throw Error('start')
    const start = fill ? 0 : Number(state.base)
    const load = async row => {
      const bytes = new Uint8Array(await row.file.slice(start, start + (fill ? 33 : W.limits.bytes)).arrayBuffer())
      return { ...row, bytes, size: row.file.size - start }
    }
    const rows = await Promise.all(state.rows.map(load))
    if (ticket !== epoch) return
    if (fill) {
      state.rows = rows.map(r => ({ ...r, value: pngWidth(r.bytes) }))
    } else {
      const steps = W.scan(rows, state.filter)
      let step, time = performance.now()
      while (!(step = steps.next()).done) {
        if (performance.now() - time > 8) {
          await new Promise(resolve => setTimeout(resolve, 0))
          if (ticket !== epoch) return
          time = performance.now()
        }
      }
      const test = state.test && await load(state.test)
      if (ticket !== epoch) return
      Object.assign(state, { rows, test, start, report: step.value })
    }
  } catch (e) {
    if (ticket !== epoch) return
    state.error = Object.hasOwn(errors(), e.message) ? e.message : 'file'
  }
  state.busy = false
  if (custom) {
    draw()
    if (state.report) $('#output').focus()
  }
}

function modal(title, body) {
  const dialog = $('dialog')
  dialog.innerHTML = `<div class="actions"><h2 id="title">${title}</h2>
    ${button('close', t('Close', '关闭') + icon('close'), 'plain')}</div>${body}`
  if (!dialog.open) dialog.showModal()
}
function exportReader() {
  const { report, test, start = 0 } = custom ? own : demo
  const c = custom ? report.candidates[own.selected] :
    report.candidates.find(item => W.read(item, test.bytes, test.value).status === 'match')
  modal(t('Export reader', '导出读取代码'), `<p>${W.hex(c.offset + start)} (${c.offset + start}) · ${c.type} · ${c.width} B</p>
    ${['py', 'js'].map(lang => `<div class="actions"><b>${lang === 'py' ? 'Python' : 'JavaScript'}</b>
      ${button('copy-' + lang, icon('copy') + t('Copy', '复制'), 'plain')}
      ${button('save-' + lang, icon('down') + t('Download', '下载'), 'plain')}</div>
      <pre id="${lang}" tabindex="0">${esc(W.snippet(c, lang, start))}</pre>`).join('')}`)
}
async function copy(button, text) {
  const label = button.innerHTML
  try {
    await navigator.clipboard.writeText(text)
    button.textContent = t('Copied', '已复制')
    setTimeout(() => { button.innerHTML = label }, 1600)
  } catch {
    const input = document.createElement('textarea')
    input.value = text
    input.readOnly = true
    input.setAttribute('aria-label', t('Copy manually', '手动复制'))
    button.after(input)
    input.select()
  }
}
document.addEventListener('click', e => {
  if (e.target.closest('.skip')) {
    e.preventDefault()
    $('#lab').focus()
    return
  }
  const el = e.target.closest('[data-action]')
  if (!el) return
  const [action, arg] = el.dataset.action.split('-')
  switch (action) {
    case 'lang':
      zh = !zh
      draw()
      $('[data-action="lang"]').focus()
      return
    case 'new': location.hash = 'puzzle=' + (seed + 1 + Math.floor(Math.random() * 999999999)) % 1e9; return
    case 'share': return copy(el, site + '#puzzle=' + seed)
    case 'test':
      revealed = true
      draw()
      $('.verdict').focus({ preventScroll: true })
      $('.verdict').scrollIntoView({ block: 'nearest' })
      return
    case 'reset':
      revealed = false
      draw()
      $('[data-action="test"]').focus()
      return
    case 'close': return $('dialog').close()
    case 'export': return exportReader()
    case 'copy': return copy(el, $('#' + arg).textContent)
    case 'save': {
      const link = document.createElement('a')
      link.href = URL.createObjectURL(new Blob([$('#' + arg).textContent], { type: 'text/plain' }))
      link.download = 'reader.' + arg
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 30000)
      return
    }
    case 'help':
      return modal(t('How it works', '工作原理'), t(
        `<p>Label at least two files with different values of one field. We try a numeric reader at every byte offset and keep all exact matches within the common window, listing up to 128.</p>
        <p>PNG mode tests four-byte unsigned big-endian numbers. The mystery logs use two-byte unsigned little-endian readings. Click any sample to download it.</p>
        <p>Use your files to try all types. The first letter means unsigned (u), signed (i) or float (f), followed by bits and byte order. Float32 labels round to the nearest binary32 value.</p>
        <p>A new file tests the listed readers without changing the fit. Even one survivor could be a coincidence. Try another value before relying on a reader.</p>`,
        `<p>给至少两个文件标注同一字段的不同值。从每个字节位置尝试读取数字，保留共同区间内的精确匹配，最多列出 128 项。</p>
        <p>PNG 示例仅测试四字节大端无符号整数。神秘记录使用双字节小端无符号整数。点击示例即可下载。</p>
        <p>使用自己的文件可以尝试全部类型。首字母表示无符号整数 (u)、有符号整数 (i) 或浮点数 (f)，后接位数和字节序。Float32 标签会舍入至最接近的单精度数。</p>
        <p>新文件只验证列出的候选，不参与拟合。只剩一个也可能是巧合，请换个值继续验证。</p>`))
    case 'add': case 'unseen': return $('#' + action).click()
    case 'clear': invalidate(); own = fresh(); break
    case 'load': {
      invalidate()
      own = fresh()
      const sampleFile = r => ({ file: new File([r.bytes], r.name), value: String(r.value) })
      own.rows = [png('coast', 96), png('alpine', 192)].map(sampleFile)
      own.test = { file: sampleFile(png('desert', 513, 173)).file }
      break
    }
    case 'remove':
      invalidate()
      if (arg === 'test') { own.test = null; own.expected = '' }
      else own.rows.splice(Number(arg), 1)
      break
    case 'find': case 'png': return analyze(action === 'png')
    case 'check':
      try {
        W.label(own.expected)
        own.checked = true
        own.error = ''
        const winner = own.report.candidates.findIndex(c => W.read(c, own.test.bytes, own.expected).status === 'match')
        if (winner >= 0 && W.read(own.report.candidates[own.selected], own.test.bytes, own.expected).status !== 'match')
          own.selected = winner
      } catch { own.error = 'label' }
      draw()
      $(own.error ? '#expected' : '#output').focus()
      return
  }
  draw()
})
document.addEventListener('input', ({ target }) => {
  if (target.id === 'expected') {
    own.expected = target.value
    $('#error').textContent = ''
    own.error = ''
    if (own.checked) {
      own.checked = false
      const pos = target.selectionStart
      $('#output').innerHTML = output()
      $('#expected').focus()
      $('#expected').setSelectionRange(pos, pos)
    }
  } else if (target.dataset.row !== undefined || target.id === 'start') {
    invalidate()
    if (target.id === 'start') own.base = target.value
    else own.rows[target.dataset.row].value = target.value
  }
})
document.addEventListener('change', ({ target }) => {
  if (target.type === 'file') add(target.files, target.id === 'unseen')
  if (target.id === 'filter') { invalidate(); own.filter = target.value }
  if (target.id === 'select') {
    own.selected = Number(target.value)
    $('#output').innerHTML = output()
    $('#select').focus()
  }
})
document.addEventListener('dragover', e => {
  e.preventDefault()
  e.target.closest('.drop')?.classList.add('over')
})
document.addEventListener('dragleave', e => e.target.closest('.drop')?.classList.remove('over'))
document.addEventListener('drop', e => {
  e.preventDefault()
  const zone = e.target.closest('.drop')
  zone?.classList.remove('over')
  if (custom && zone) add(e.dataTransfer.files, zone.dataset.action === 'unseen')
})
window.addEventListener('hashchange', () => {
  $('dialog').close()
  route()
})
route()
