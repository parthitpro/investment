// Minimal XLSX reader for browser use — no npm dependency.
// Parses the ZIP container, inflates the worksheet XML, and returns rows of strings.

function columnIndex(ref) {
  const letters = String(ref || '').replace(/\d/g, '').toUpperCase()
  let n = 0
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64)
  return Math.max(0, n - 1)
}

async function inflate(bytes, method) {
  if (method === 0) return new TextDecoder().decode(bytes)
  if (typeof DecompressionStream === 'undefined') throw new Error('This browser cannot read .xlsx files. Please save the report as CSV instead.')
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  return await new Response(stream).text()
}

function parseSharedStrings(xml) {
  const doc = new DOMParser().parseFromString(xml, 'application/xml')
  return [...doc.getElementsByTagName('si')].map((si) => si.textContent || '')
}

function parseSheet(xml, shared) {
  const doc = new DOMParser().parseFromString(xml, 'application/xml')
  const out = []
  for (const row of doc.getElementsByTagName('row')) {
    const cells = []
    for (const cell of row.getElementsByTagName('c')) {
      const index = columnIndex(cell.getAttribute('r'))
      const type = cell.getAttribute('t')
      let value = ''
      if (type === 'inlineStr') {
        const is = cell.getElementsByTagName('is')[0]
        value = is ? is.textContent : ''
      } else {
        const v = cell.getElementsByTagName('v')[0]
        const raw = v ? v.textContent : ''
        value = type === 's' ? (shared[Number(raw)] || '') : raw
      }
      cells[index] = String(value ?? '').trim()
    }
    const width = Math.max(cells.length, ...[0])
    for (let i = 0; i < width; i++) if (cells[i] === undefined) cells[i] = ''
    out.push(cells)
  }
  return out
}

export async function readXlsx(file) {
  const buffer = await file.arrayBuffer()
  const bytes = new Uint8Array(buffer)
  const view = new DataView(buffer)
  let eocd = -1
  for (let i = bytes.length - 22; i >= 0; i--) {
    if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break }
  }
  if (eocd < 0) throw new Error('Not a valid .xlsx file.')
  const count = view.getUint16(eocd + 10, true)
  const cdOffset = view.getUint32(eocd + 16, true)
  const entries = {}
  let p = cdOffset
  for (let i = 0; i < count; i++) {
    if (view.getUint32(p, true) !== 0x02014b50) break
    const method = view.getUint16(p + 10, true)
    const compressedSize = view.getUint32(p + 20, true)
    const nameLen = view.getUint16(p + 28, true)
    const extraLen = view.getUint16(p + 30, true)
    const commentLen = view.getUint16(p + 32, true)
    const localOffset = view.getUint32(p + 42, true)
    const name = new TextDecoder().decode(bytes.slice(p + 46, p + 46 + nameLen))
    entries[name] = { method, compressedSize, localOffset }
    p += 46 + nameLen + extraLen + commentLen
  }

  const sheetName = Object.keys(entries).find((n) => /^xl\/worksheets\/sheet\d+\.xml$/.test(n))
  if (!sheetName) throw new Error('No worksheet found in this file.')

  const readEntry = async (name) => {
    const entry = entries[name]
    const offset = entry.localOffset
    const nameLen = view.getUint16(offset + 26, true)
    const extraLen = view.getUint16(offset + 28, true)
    const start = offset + 30 + nameLen + extraLen
    return await inflate(bytes.slice(start, start + entry.compressedSize), entry.method)
  }

  const shared = entries['xl/sharedStrings.xml'] ? parseSharedStrings(await readEntry('xl/sharedStrings.xml')) : []
  return parseSheet(await readEntry(sheetName), shared)
}
