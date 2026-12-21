import fontkit from '@pdf-lib/fontkit'
import {
  PDFDocument, PageSizes, beginText, endText, fill, rectangle,
  setFillingRgbColor, setFontAndSize, setTextMatrix, showText,
} from 'pdf-lib'
import kruk from '../res/fonts/Kruk-Kalashn-edit-VG.ttf?url'
import damaskin from '../res/fonts/NewDamaskin.ttf?url'
import afonit from '../res/fonts/afonit01-red-for-kruk.ttf?url'
import grebnev from '../res/fonts/GrebnevUCS.ttf?url'
import bravura from '../res/fonts/BravuraText.woff?url'

const fontUrls = new Map([
  ['Kruk', kruk],
  ['NewDamaskin', damaskin],
  ['Afonit', afonit],
  ['GrebnevUCS', grebnev],
  ['Bravura Text', bravura],
])

// Only score ink. In particular, notes and clefs are aria-hidden too.
const content = '.symbol, .text, .text-line, .pagination, .paragraph-clef, .bravura-note-item > span'
const [width, height] = PageSizes.A4

function fontFor(family, char) {
  // NewDamaskinBucvica excludes the legacy capitals via unicode-range;
  // the remaining Russian capitals are absent from its cmap. Old Slavonic
  // initials use the unrestricted NewDamaskin family and its legacy slots.
  if (family === 'NewDamaskinBucvica') return /[А-Я]/u.test(char) ? 'Afonit' : 'NewDamaskin'
  // The underlay uses GrebnevUCS for characters outside NewDamaskin's
  // legacy repertoire. Keep the same fallback in the PDF as on the sheet.
  if (family === 'NewDamaskin' && !/^[а-яЕЗИОПУФШЭЮЯ,./01-]$/u.test(char)) return 'GrebnevUCS'
  if (!fontUrls.has(family)) throw new Error(`Неизвестный шрифт партитуры: ${family}`)
  return family
}

function ink(color) {
  const match = /^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/.exec(color)
  if (!match) throw new Error(`Не удалось определить цвет партитуры: ${color}`)
  return setFillingRgbColor(match[1] / 255, match[2] / 255, match[3] / 255)
}

// Range returns the font box, not the baseline or the ink bounds. Ask the
// browser for that same font's ascent, including platform-specific rounding.
// No canvas drawing and no probes inserted into the editor's layout.
function baselineMetrics() {
  const ascents = new Map()
  let context
  return (style, char) => {
    const font = `${style.fontSize} ${style.fontFamily}`
    if (!ascents.has(font)) {
      context ??= document.createElement('canvas').getContext('2d')
      context.font = font
      const { fontBoundingBoxAscent } = context.measureText(char)
      if (!Number.isFinite(fontBoundingBoxAscent)) throw new Error('Недоступны метрики шрифта')
      ascents.set(font, fontBoundingBoxAscent)
    }
    return ascents.get(font)
  }
}

function measurePage(sheet, ascent, families) {
  const box = sheet.getBoundingClientRect()
  if (!box.width || !box.height) throw new Error('Не удалось измерить страницу')
  const sx = width / box.width
  const sy = height / box.height
  const lines = []
  const glyphs = []
  const range = document.createRange()

  for (const line of sheet.querySelectorAll('.paragraph-staff-lines > span')) {
    const rect = line.getBoundingClientRect()
    const style = getComputedStyle(line)
    if (!rect.height || style.visibility !== 'visible') continue
    lines.push({
      x: (rect.left - box.left) * sx, y: (box.bottom - rect.bottom) * sy,
      width: rect.width * sx, height: rect.height * sy, color: style.borderTopColor,
    })
  }

  function measureText(node, style, color) {
    const family = style.fontFamily.split(',', 1)[0].replace(/["']/g, '').trim()
    const size = parseFloat(style.fontSize) * sy
    const uppercase = style.textTransform === 'uppercase'
    let baseline
    let offset = 0
    for (const source of node.data) {
      const start = offset
      offset += source.length
      // Whitespace, including collapsed spaces and line ends, has already
      // positioned the next glyph. Zero-advance marks, however, carry ink.
      if (/\s/u.test(source)) continue
      const char = uppercase ? source.toUpperCase() : source
      const font = fontFor(family, char)
      families.add(font)
      baseline ??= ascent(style, char)
      range.setStart(node, start)
      range.setEnd(node, offset)
      const rect = range.getBoundingClientRect()
      if (!rect.height) throw new Error(`Не удалось измерить символ «${char}»`)
      // A range inside a combining cluster can cover the entire base letter.
      const origin = /\p{M}/u.test(char) ? rect.right : rect.left
      glyphs.push({
        char, font, size, color,
        x: (origin - box.left) * sx,
        y: (box.bottom - rect.top - baseline) * sy,
      })
    }
  }

  function visit(element, underlayColor) {
    const style = getComputedStyle(element)
    if (style.display === 'none' || style.visibility !== 'visible') return
    for (const node of element.childNodes) {
      if (node.nodeType === Node.TEXT_NODE) {
        measureText(node, style, underlayColor || style.color)
      } else if (node.nodeType === Node.ELEMENT_NODE && node.matches('span:not(.insert-caret):not(.insert-caret-end)')) {
        visit(node, underlayColor)
      }
    }
  }

  for (const element of sheet.querySelectorAll(content)) {
    // The underlay turns red on hover; that is an editing affordance.
    const hovered = element.matches('.text:not(.bucvica-letter):hover')
    visit(element, hovered ? getComputedStyle(element.parentElement).color : null)
  }
  return { lines, glyphs }
}

async function embedFont(pdf, family) {
  const response = await fetch(fontUrls.get(family))
  if (!response.ok) throw new Error(`Не удалось загрузить шрифт ${family}`)
  // Subsetting also converts Bravura's WOFF container into a PDF TrueType font.
  const font = await pdf.embedFont(await response.arrayBuffer(), { subset: true })
  const codes = new Map()
  function encode(char) {
    if (!codes.has(char)) {
      // fontkit replaces default-ignorables (including discretionary
      // hyphens at line breaks) with a space. Also check for cmap holes:
      // .notdef always has subset CID 0.
      const supported = !/\p{Default_Ignorable_Code_Point}/u.test(char)
        && font.getCharacterSet().includes(char.codePointAt(0))
      const code = supported && font.encodeText(char)
      if (!code || code.toString() === '<0000>') {
        throw new Error(`В шрифте ${family} нет символа «${char}»`)
      }
      codes.set(char, code)
    }
    return codes.get(char)
  }
  return { font, encode }
}

function drawPage(page, { lines, glyphs }, fonts) {
  for (const line of lines) {
    page.pushOperators(ink(line.color), rectangle(line.x, line.y, line.width, line.height), fill())
  }
  if (!glyphs.length) return

  // One resource per typeface on this page. Absolute text matrices preserve
  // DOM kerning, offsets, centering and wraps without a second layout pass.
  const resources = new Map()
  let previous
  page.pushOperators(beginText())
  for (const glyph of glyphs) {
    const { font, encode } = fonts.get(glyph.font)
    if (previous?.font !== glyph.font || previous.size !== glyph.size) {
      if (!resources.has(font)) resources.set(font, page.node.newFontDictionary(font.name, font.ref))
      page.pushOperators(setFontAndSize(resources.get(font), glyph.size))
    }
    if (previous?.color !== glyph.color) page.pushOperators(ink(glyph.color))
    page.pushOperators(setTextMatrix(1, 0, 0, 1, glyph.x, glyph.y), showText(encode(glyph.char)))
    previous = glyph
  }
  page.pushOperators(endText())
}

/**
 * Capture already laid-out A4 sheets synchronously before fetching any fonts.
 * @param {HTMLElement[]} pages
 * @returns {Promise<Uint8Array>}
 */
export async function renderVectorPdf(pages) {
  const families = new Set()
  const ascent = baselineMetrics()
  const sheets = pages.map(page => measurePage(page, ascent, families))
  const pdf = await PDFDocument.create()
  pdf.registerFontkit(fontkit)
  const fonts = new Map()
  await Promise.all(Array.from(families, async family => {
    fonts.set(family, await embedFont(pdf, family))
  }))
  for (const sheet of sheets) drawPage(pdf.addPage(PageSizes.A4), sheet, fonts)
  return pdf.save()
}
