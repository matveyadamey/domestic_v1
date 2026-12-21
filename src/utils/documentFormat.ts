import { normalizeKrukHtmlValue } from './resolveNotes'
import type { KrukMusic } from './resolveNotes'

export type ScoreItem =
  | (KrukMusic & { type: 'KRUK'; value: string; text?: string })
  | { type: 'BUCVICA' | 'TEXT'; text: string; value?: string }
  | { type: 'BREAK'; value?: string; text?: string }
export type Paragraph = ScoreItem[]
// A page here is a manual boundary. Automatic sheet breaks are UI-only.
export type ManualPage = Paragraph[]
export type PaperStyle = { [K in keyof typeof DEFAULT_PAPER_STYLE]: number | string }
export interface Score {
  syllables: ManualPage[]
  paperStyle?: Partial<PaperStyle>
  showPagination?: boolean
  showDvoeznamennik?: boolean
}

export const DEFAULT_PAPER_STYLE = {
  fontSize: 40,
  textSize: 16,
  lineTextSize: 24,
  notesSize: 100,
  staffTextGap: 16,
  titleBannersGap: 4,
  sizeOfBucvica: 20,
  sizeOfPage: 900,
}

export const STYLE_RANGES: Record<keyof PaperStyle, [number, number]> = {
  fontSize: [30, 80],
  textSize: [12, 40],
  lineTextSize: [12, 40],
  notesSize: [50, 150],
  staffTextGap: [0, 25],
  titleBannersGap: [0, 50],
  sizeOfBucvica: [20, 80],
  sizeOfPage: [1, Infinity],
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
const isString = (value: unknown): value is string => typeof value === 'string'
const isOptionalFlag = (value: unknown): value is boolean | undefined =>
  value === undefined || typeof value === 'boolean'

function checkStyle(style: unknown): asserts style is Partial<PaperStyle> {
  if (!isObject(style)) throw new Error('Неверный формат настроек страницы')
  Object.keys(style).forEach((key) => {
    if (!Object.prototype.hasOwnProperty.call(STYLE_RANGES, key)) {
      throw new Error('Неизвестный параметр оформления страницы')
    }
    const [min, max] = STYLE_RANGES[key as keyof PaperStyle]
    const raw = style[key]
    const number = isString(raw) && /^\d+(?:\.\d+)?$/.test(raw) ? Number(raw) : raw
    if (typeof number !== 'number' || !Number.isFinite(number) || number < min || number > max) {
      throw new Error(`Недопустимое значение настройки страницы «${key}»`)
    }
  })
}

// В шрифте крюков «<» — часть начертаний <7, <9, <(, <:, <{ и <>.
// Помимо глифов допустимы только целые, невложенные пометы из каталога.
const KRUK_VALUE = /^(?:[^<]|<(?=[79(:{>])|<span class=(["'])red(?: (?:perevodka|dop_pometa))?\1>[^<]+<\/span>)+$/

function readSymbol(item: unknown): ScoreItem {
  if (!isObject(item)) throw new Error('В абзаце найден неверный элемент')
  const { type, value, text } = item
  if (text !== undefined && !isString(text)) throw new Error('Текст должен быть строкой')
  if (value !== undefined && !isString(value)) throw new Error('Значение символа должно быть строкой')
  if (type === 'BREAK') return item as ScoreItem
  if (type === 'TEXT' || type === 'BUCVICA') {
    if (text === undefined) throw new Error('Не указан текст строки или буквицы')
    return item as ScoreItem
  }
  if (type !== 'KRUK') throw new Error('Неизвестный тип элемента в абзаце')
  if (!value) throw new Error('Не указано начертание знамени')

  const { name, pitch, notes, notesFixed, opts } = item
  if ((name != null && !isString(name)) || (pitch != null && !isString(pitch)) ||
      (notes != null && !isString(notes)) || !isOptionalFlag(notesFixed) ||
      (opts != null && (!Array.isArray(opts) || !opts.every(isString)))) {
    throw new Error('Неверный формат свойств знамени')
  }
  const fixed = normalizeKrukHtmlValue(value)
  if (!KRUK_VALUE.test(fixed)) throw new Error('Недопустимая разметка в начертании знамени')
  return (fixed === value ? item : { ...item, value: fixed }) as ScoreItem
}

// Копируем только ветки, в которых исправили старую разметку.
function readList<T>(list: unknown, readItem: (item: unknown) => T, message: string): T[] {
  if (!Array.isArray(list)) throw new Error(message)
  let result = list
  for (let i = 0; i < list.length; i += 1) {
    const item = readItem(list[i])
    if (item !== list[i]) {
      if (result === list) result = list.slice()
      result[i] = item
    }
  }
  return result
}

const readParagraph = (paragraph: unknown) => readList(paragraph, readSymbol, 'Неверный формат абзаца')
const readPage = (page: unknown) => readList(page, readParagraph, 'Неверный формат страницы')

export function readScore(value: unknown): Score {
  const score: unknown = Array.isArray(value) ? { syllables: value } : value
  if (!isObject(score)) throw new Error('Неверный формат документа')
  const { syllables, paperStyle, showPagination, showDvoeznamennik } = score
  if (paperStyle !== undefined) checkStyle(paperStyle)
  if (!isOptionalFlag(showPagination) || !isOptionalFlag(showDvoeznamennik)) {
    throw new Error('Неверные настройки нумерации страниц или двоезнаменника')
  }
  const pages = readList(syllables, readPage, 'В документе нет списка страниц')
  if (!pages.length) throw new Error('В документе должна быть хотя бы одна страница')
  return { syllables: pages, paperStyle, showPagination, showDvoeznamennik }
}
