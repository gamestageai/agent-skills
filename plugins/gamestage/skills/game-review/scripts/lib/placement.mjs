// The screen sizes a game is made for, read from its gamestage.yaml.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

export const DEFAULT_SIZES = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
]

// A placement gives widths only. The narrowest phone is captured at a short
// height, where the keyboard crowds the board; the widest at a tall one.
export const MIN_HEIGHT = 640
export const MAX_HEIGHT = 932

// Placement in gamestage.yaml, read leniently. Two shapes are understood:
//
//   experience:                       what `gamestage create` writes
//     placement:
//       name: lobby
//       widths: { min: 360, max: 430 }     (or min: and max: on their own lines)
//       insets: { top: 56, bottom: 34 }
//
//   placement:                        a list of sizes, written by hand
//     - width: 375
//       height: 700
//       insets: { top: 47 }
//
// The first gives two sizes, min and max, each with the insets; the second one
// per list item. Insets are px and reach the page as --gs-inset-top and so on.
const scalar = (v) => String(v ?? '').replace(/\s+#.*$/, '').trim().replace(/^["']|["']$/g, '')

function flow(text) {
  const inner = /^\{(.*)\}$/.exec(text.trim())
  if (!inner) return text
  return Object.fromEntries(inner[1].split(',').filter((p) => p.includes(':')).map((p) => p.split(/:(.*)/s).slice(0, 2).map(scalar)))
}

// A small indentation parser: maps, lists of maps and `{ a: 1 }` flow maps.
function parseYamlBlock(lines, start, indent) {
  const isList = /^-(\s|$)/.test(lines[start].text.slice(indent))
  const result = isList ? [] : {}
  let i = start
  while (i < lines.length && lines[i].indent >= indent) {
    if (lines[i].indent > indent) { i++; continue }
    let text = lines[i].text.slice(indent)
    if (isList) {
      if (!/^-(\s|$)/.test(text)) break
      text = text.replace(/^-\s*/, '')
      const item = {}
      result.push(item)
      const inline = /^(\w+)\s*:\s*(.*)$/.exec(text)
      const itemIndent = indent + 2
      if (inline) {
        item[inline[1]] = flow(scalar(inline[2]))
        i++
      } else i++
      while (i < lines.length && lines[i].indent >= itemIndent && !/^-(\s|$)/.test(lines[i].text.slice(indent)) ) {
        const kv = /^(\w+)\s*:\s*(.*)$/.exec(lines[i].text.slice(lines[i].indent))
        if (!kv || lines[i].indent !== itemIndent) { i++; continue }
        if (scalar(kv[2]) === '' && lines[i + 1]?.indent > itemIndent) {
          const [child, next] = parseYamlBlock(lines, i + 1, lines[i + 1].indent)
          item[kv[1]] = child
          i = next
        } else {
          item[kv[1]] = flow(scalar(kv[2]))
          i++
        }
      }
      continue
    }
    const kv = /^(\w+)\s*:\s*(.*)$/.exec(text)
    if (!kv) { i++; continue }
    if (scalar(kv[2]) === '' && lines[i + 1]?.indent > indent) {
      const [child, next] = parseYamlBlock(lines, i + 1, lines[i + 1].indent)
      result[kv[1]] = child
      i = next
    } else {
      result[kv[1]] = flow(scalar(kv[2]))
      i++
    }
  }
  return [result, i]
}

const px = (v) => (Number.isFinite(parseFloat(v)) ? parseFloat(v) : 0)
const insetsOf = (raw) =>
  raw && typeof raw === 'object' && !Array.isArray(raw) ? Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, px(v)])) : undefined

export function readPlacement(yamlText) {
  const lines = yamlText
    .split(/\r?\n/)
    .map((raw) => ({ text: raw.replace(/\s+$/, ''), indent: raw.search(/\S/) }))
    .filter((l) => l.text.trim() && !l.text.trim().startsWith('#'))
  const at = lines.findIndex((l) => /^placement\s*:\s*$/.test(l.text.trim()))
  if (at < 0 || !(lines[at + 1]?.indent > lines[at].indent)) return null
  const [block] = parseYamlBlock(lines, at + 1, lines[at + 1].indent)
  const named = (width, edge) => ({
    width,
    height: edge === 'min' ? MIN_HEIGHT : edge === 'max' ? MAX_HEIGHT : width < 500 ? 844 : 1024,
    ...(insetsOf(block.insets) ? { insets: insetsOf(block.insets) } : {}),
    ...(edge ? { edge } : {}),
  })
  let out = []
  if (Array.isArray(block)) {
    out = block
      .filter((s) => Number(s.width) > 0)
      .map((s) => ({
        width: Number(s.width),
        height: Number(s.height) > 0 ? Number(s.height) : Number(s.width) < 500 ? 844 : 1024,
        ...(insetsOf(s.insets) ? { insets: insetsOf(s.insets) } : {}),
      }))
  } else if (block.widths && typeof block.widths === 'object') {
    const { min, max } = block.widths
    if (Number(min) > 0) out.push(named(Number(min), 'min'))
    if (Number(max) > 0 && Number(max) !== Number(min)) out.push(named(Number(max), 'max'))
  } else if (Number(block.width) > 0) out.push(named(Number(block.width)))
  return out.length ? out : null
}

export function resolveSizes(opts, readFile = (p) => (existsSync(p) ? readFileSync(p, 'utf8') : null)) {
  if (opts.sizes) return opts.sizes
  const yamlPath = opts.folder ? join(opts.folder, 'gamestage.yaml') : null
  const text = yamlPath ? readFile(yamlPath) : null
  return (text && readPlacement(text)) || DEFAULT_SIZES
}
