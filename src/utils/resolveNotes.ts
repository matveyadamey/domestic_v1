import { KRUKI, COMPOSITIONS } from '../res'
import indexData from '../res/notesIndex.json'
import { normalizePitchLetter, parseHightsForBravura, type BravuraNote, type PitchLetter } from './musicMap'

type OptionalString = string | null | undefined
type Options = readonly string[] | null | undefined

export interface KrukMusic {
  name?: string | null
  pitch?: string | null
  opts?: readonly string[] | null
  notes?: string | null
  notesFixed?: boolean
}

interface NoteInput extends KrukMusic {
  type?: 'KRUK' | 'TEXT' | 'BUCVICA' | 'BREAK'
  text?: string
  value?: string
  prevNotes?: string | null
  prevPitch?: string | null
  nextNotes?: string | null
  nextPitch?: string | null
}

type MusicSyllable = NoteInput & Required<Pick<NoteInput, 'type'>>

type Paragraph = readonly MusicSyllable[]
type NotesMap = Partial<Record<number, string>>
export type ParagraphMusic = readonly (readonly BravuraNote[])[]

interface CatalogSymbol extends KrukMusic {
  name: string
  pitch: string
  value: string
  opts: readonly string[]
}

const notesIndex: Readonly<Record<string, string | undefined>> = indexData

/** Fix common HTML glitches in exported kruk glyph markup. */
export const normalizeKrukHtmlValue = (value: string): string => {
  if (!value || typeof value !== 'string' || !value.includes('<')) return value
  return value
    .replace(/<span\s+<span/gi, '<span')
    .replace(/<span<span/gi, '<span')
}

/** Pitch letters in ascending diatonic order, starting with Ми малой. */
const LETTER_TO_PITCH: Record<PitchLetter, string> = {
  E: 'Ми малой',
  F: 'Фа малой',
  G: 'Ут низкое',
  N: 'Ре низкое',
  h: 'Ми низкое',
  g: 'Ут',
  n: 'Ре',
  s: 'Ми',
  m: 'Фа',
  p: 'Соль',
  v: 'Ля',
  M: 'Фа высокое',
  P: 'Соль высокое',
  V: 'Ля высокое',
}

const PITCH_ASCENDING = Object.values(LETTER_TO_PITCH)

/** Last pitch letter in a notes string like "н1с1м2" → pometa name (e.g. "Фа") */
export const lastPitchFromNotes = (notesString?: string | null): string | null => {
  if (!notesString || typeof notesString !== 'string') return null
  for (let i = notesString.length - 1; i >= 0; i -= 1) {
    const letter = normalizePitchLetter(notesString[i])
    if (letter) return LETTER_TO_PITCH[letter]
  }
  return null
}

/** Pometa one diatonic step below (or null at the bottom of the list). */
export const pitchBelow = (pitch: OptionalString): string | null => {
  if (!pitch || pitch === '-') return null
  const i = PITCH_ASCENDING.indexOf(pitch)
  if (i <= 0) return null
  return PITCH_ASCENDING[i - 1]
}

/** Pitch "-" / empty = равенство without pometa. */
export const isEqualityPitch = (pitch: OptionalString): pitch is '-' | '' | null | undefined => (
  pitch === '-' || pitch === '' || pitch == null
)

export const isGolubchikName = (name: OptionalString) => (
  typeof name === 'string' && name.indexOf('Голубчик') === 0
)

export const hasRavenstvoOpt = (opts: Options) => (
  Array.isArray(opts) && opts.indexOf('Равенство') !== -1
)

/**
 * Голубчик без пометы (pitch «-», без опции «Равенство»): фигура к следующему
 * крюку, ступенью ниже его пометы (перед Фа → ре–ми).
 */
export const usesForwardEquality = (name: OptionalString, pitch: OptionalString, opts?: Options) => (
  isGolubchikName(name) && isEqualityPitch(pitch) && !hasRavenstvoOpt(opts)
)

/**
 * Голубчик с равенством: подходит к помете / последней ноте *предыдущего* крюка.
 */
export const usesGolubchikBackwardEquality = (name: OptionalString, pitch: OptionalString, opts?: Options) => (
  isGolubchikName(name) && isEqualityPitch(pitch) && hasRavenstvoOpt(opts)
)

export const isZmiycaName = (name: OptionalString) => (
  typeof name === 'string' && name.indexOf('Змийца') === 0
)

/** Suffix families shared by many azbuka names (Малая/Средняя закрытая, стрелы…). */
const familySuffixForPitch = (pitch: OptionalString) => {
  switch (pitch) {
    case 'Ут низкое':
    case 'Ут':
    case 'Фа':
    case 'Фа высокое':
      return ' Ут и Фа'
    case 'Ре низкое':
    case 'Ре':
    case 'Соль':
    case 'Соль высокое':
      return ' Ре и Соль'
    case 'Ми низкое':
    case 'Ми':
    case 'Ля':
    case 'Ля высокое':
      return ' Ми и Ля'
    default:
      return null
  }
}

/**
 * Азбучное семейство Змийцы по помете (верхняя = 2-я нота фигуры).
 * Соль/Соль высокое в индексе лежат на «Змийца Ре».
 */
export const zmiycaNameForPitch = (pitch: OptionalString): string | null => {
  const family = familySuffixForPitch(pitch)
  if (family === ' Ре и Соль') return 'Змийца Ре'
  return family ? `Змийца${family}` : null
}

/**
 * Remap azbuka name so lookup uses the previous pometa's family.
 * Змийца has irregular «Ре»/«Соль»; others swap Ут и Фа / Ре и Соль / Ми и Ля.
 */
export const equalityNameForPitch = (name: string, targetPitch: OptionalString): string => {
  if (!name || !targetPitch) return name
  if (isZmiycaName(name)) return zmiycaNameForPitch(targetPitch) || name
  const fam = familySuffixForPitch(targetPitch)
  if (!fam) return name
  return name.replace(/ Ут и Фа$| Ре и Соль$| Ми и Ля$/, fam)
}

/**
 * Любой крюк с «Равенство» — к предыдущему; также pitch «-» (кроме голубчика без пометы).
 */
export const usesBackwardEquality = (name: OptionalString, pitch: OptionalString, opts?: Options) => (
  hasRavenstvoOpt(opts) || (isEqualityPitch(pitch) && !isGolubchikName(name))
)

/** @deprecated use usesBackwardEquality — kept for call sites/tests */
export const usesZmiycaBackwardEquality = (name: OptionalString, opts?: Options) => (
  isZmiycaName(name) && hasRavenstvoOpt(opts)
)

export const makeNotesKey = (name: string, pitch: string, opts?: Options): string => {
  const optsPart = opts && opts.length > 1 ? opts.slice().sort().join(',') : opts?.[0] ?? ''
  return `${name}|${pitch}|${optsPart}`
}

/**
 * Ключи из kruk2 содержат ещё и «семейную» опцию (Светлая, Громная…), которой нет
 * в каталоге, и «Сорочья-ножка» через дефис. Опция подставляется, только если её
 * основа есть в имени знамени.
 */
const FAMILY_OPTS = [
  'Простая', 'Мрачная', 'Светлая', 'Тресветлая', 'Громная', 'Громосветлая',
  'Громокрыжная', 'Крыжевая', 'Возводная', 'Трясосветлая', 'Запятая', 'Малая',
].map(option => ({ option, stem: option.slice(0, -2).toLowerCase() }))

const byValue = new Map<string, CatalogSymbol>()
const catalogNotes = new Map<string, string>()
const catalog: readonly { value: readonly CatalogSymbol[] }[] = KRUKI
for (const group of catalog) {
  for (const symbol of group.value) {
    const { value, name, pitch, opts, notes } = symbol
    byValue.set(value, symbol)
    const normalized = normalizeKrukHtmlValue(value)
    if (normalized !== value && !byValue.has(normalized)) byValue.set(normalized, symbol)

    // Equality is contextual, not a fixed template.
    if (!notes || isEqualityPitch(pitch) || hasRavenstvoOpt(opts)) continue
    const key = makeNotesKey(name, pitch, opts)
    if (!catalogNotes.has(key)) catalogNotes.set(key, notes)
  }
}

function usableNotes(notes: OptionalString): string | null {
  return notes && notes !== '###' ? notes : null
}

/** Catalog first, then kruk2 exact, hyphenated and family-specific keys. */
function lookupStrict(name: string, pitch: string, opts?: Options): string | null {
  const key = makeNotesKey(name, pitch, opts)
  const exact = catalogNotes.get(key) || usableNotes(notesIndex[key])
  if (exact) return exact

  let variants = opts ?? []
  if (variants.includes('Сорочья ножка')) {
    variants = variants.map(o => (o === 'Сорочья ножка' ? 'Сорочья-ножка' : o))
    const found = usableNotes(notesIndex[makeNotesKey(name, pitch, variants)])
    if (found) return found
  }
  const lower = name.toLowerCase()
  for (const { option, stem } of FAMILY_OPTS) {
    if (!lower.includes(stem) || variants.includes(option)) continue
    const found = usableNotes(notesIndex[makeNotesKey(name, pitch, variants.concat(option))])
    if (found) return found
  }
  return null
}

export const lookupNotesString = (name: OptionalString, pitch: OptionalString, opts?: Options): string | null => {
  if (!name || !pitch) return null
  return lookupStrict(name, pitch, opts) || usableNotes(notesIndex[`${name}|${pitch}`])
}

function lookupWithEqualityOpts(name: string, pitch: string, opts: Options): string | null {
  const stripped = opts?.includes('Равенство') ? opts.filter(o => o !== 'Равенство') : opts
  return lookupStrict(name, pitch, stripped)
    || (stripped !== opts ? lookupStrict(name, pitch, opts) : null)
    || usableNotes(notesIndex[`${name}|${pitch}`])
    || (stripped?.length ? lookupStrict(name, pitch) : null)
}

function explicitPitch(pitch: OptionalString): string | null {
  return isEqualityPitch(pitch) ? null : pitch
}

function lookupBackward(name: string, opts: Options, target: string | null): string | null {
  if (!target) return null
  const family = equalityNameForPitch(name, target)
  return lookupWithEqualityOpts(family, target, opts)
    || (family !== name ? lookupWithEqualityOpts(name, target, opts) : null)
}

function lookupForward(name: string, opts: Options, following: string | null): string | null {
  const target = pitchBelow(following)
  return target ? lookupWithEqualityOpts(name, target, opts) : null
}

/** Backward равенство prefers the last note over the preceding pometa. */
export const resolveEqualityNotes = ({ name, opts, prevNotes, prevPitch }: NoteInput): string | null => (
  name ? lookupBackward(name, opts, lastPitchFromNotes(prevNotes) || explicitPitch(prevPitch)) : null
)

/** Голубчик без пометы: one step below the following pometa or final note. */
export const resolveForwardEqualityNotes = ({ name, opts, nextNotes, nextPitch }: NoteInput): string | null => (
  name ? lookupForward(name, opts, explicitPitch(nextPitch) || lastPitchFromNotes(nextNotes)) : null
)

export const effectivePitchOf = (item: KrukMusic | null, notesString?: string | null): string | null => (
  explicitPitch(item?.pitch) || lastPitchFromNotes(notesString)
)

interface Neighbours {
  previous: string | null
  following: string | null
  skippedFollowing?: boolean
  refresh?: boolean
}

// During the right-to-left pass, flag only lookups whose context can change.
// This includes equalities identified by the glyph of a legacy, nameless kruk.
function resolveSign({ name, pitch, opts }: KrukMusic, context: Neighbours): string | null {
  if (!name) return null
  if (usesForwardEquality(name, pitch, opts)) {
    if (context.skippedFollowing) context.refresh = true
    return lookupForward(name, opts, context.following)
  }
  if (usesBackwardEquality(name, pitch, opts)) {
    context.refresh = true
    const resolved = lookupBackward(name, opts, context.previous)
    if (resolved) return resolved
  }
  return isEqualityPitch(pitch) ? null : lookupNotesString(name, pitch, opts)
}

function resolveKruk(item: NoteInput, context: Neighbours, fallback = item.notes): string | null {
  if (item.notesFixed) return usableNotes(item.notes)
  // Prefer live metadata and catalog mappings even when stored notes are stale.
  const fromMeta = resolveSign(item, context)
  if (fromMeta) return fromMeta
  if (item.value) {
    const symbol = byValue.get(item.value) ?? byValue.get(normalizeKrukHtmlValue(item.value))
    if (symbol) {
      const resolved = resolveSign(symbol, context)
      if (resolved) return resolved
    }
  }
  return fallback || null
}

export const resolveNotesString = (item: NoteInput): string | null => resolveKruk(item, {
  previous: lastPitchFromNotes(item.prevNotes) || explicitPitch(item.prevPitch),
  following: explicitPitch(item.nextPitch) || lastPitchFromNotes(item.nextNotes),
})

interface CompositionNode {
  children: Map<string, CompositionNode>
  notes?: readonly string[]
}

// The longest matching run wins. For equal runs (different гласы), keep the
// first melody in catalog order. Build this index once, not per paragraph.
const compositions: CompositionNode = { children: new Map() }
for (const group of COMPOSITIONS) {
  for (const { value, valueNotes } of group.value) {
    if (value.length !== valueNotes.length || !valueNotes.some(usableNotes)) continue
    let node = compositions
    for (const glyph of value) {
      let child = node.children.get(glyph)
      if (!child) {
        child = { children: new Map() }
        node.children.set(glyph, child)
      }
      node = child
    }
    node.notes ??= valueNotes
  }
}

function compositionAt(paragraph: Paragraph, start: number): readonly string[] | undefined {
  let node: CompositionNode | undefined = compositions
  let longest: readonly string[] | undefined
  for (let i = start; i < paragraph.length; i += 1) {
    const item = paragraph[i]
    if (item?.type !== 'KRUK' || !item.value) break
    node = node.children.get(normalizeKrukHtmlValue(item.value))
    if (!node) break
    if (node.notes) longest = node.notes
    if (!node.children.size) break
  }
  return longest
}

function stampCompositions<T extends MusicSyllable>(paragraph: readonly T[]): T[] | undefined {
  let result: T[] | undefined
  for (let i = 0; i < paragraph.length;) {
    const melody = compositionAt(paragraph, i)
    if (!melody) {
      i += 1
      continue
    }
    for (let k = 0; k < melody.length; k += 1) {
      const notes = usableNotes(melody[k])
      const item = paragraph[i + k]
      if (!notes || (item.notesFixed && item.notes)) continue
      result ??= paragraph.slice()
      result[i + k] = { ...item, notes, notesFixed: true }
    }
    i += melody.length
  }
  return result
}

/** Legacy import API returns a shallow copy even if nothing was stamped. */
export function applyCompositionNotesToParagraph<T extends MusicSyllable>(paragraph: readonly T[]): readonly T[] {
  if (!Array.isArray(paragraph)) return paragraph
  return stampCompositions(paragraph) ?? paragraph.slice()
}

function computeParagraphNotes(paragraph: Paragraph): NotesMap {
  const items = stampCompositions(paragraph) ?? paragraph
  const notes: NotesMap = {}
  // undefined: final; null: revisit with no immediate next pitch.
  const refresh: (string | null | undefined)[] = []
  const context: Neighbours = { previous: null, following: null }

  // Resolve chains of Голубчик без пометы from the right, looking through
  // unresolved signs. Keep the immediate neighbour for the equality pass.
  for (let i = items.length - 1; i >= 0; i -= 1) {
    const item = items[i]
    if (item?.type !== 'KRUK') continue
    context.refresh = false
    const melody = resolveKruk(item, context)
    if (melody) notes[i] = melody
    if (context.refresh) refresh[i] = context.skippedFollowing ? null : context.following

    context.skippedFollowing = !melody && isEqualityPitch(item.pitch)
    if (!context.skippedFollowing) context.following = effectivePitchOf(item, melody)
  }

  // Backward equality prefers the last sounding note over a bare pometa.
  let previousLast: string | null = null
  context.skippedFollowing = false
  for (let i = 0; i < refresh.length; i += 1) {
    const item = items[i]
    if (item?.type !== 'KRUK') continue
    const following = refresh[i]
    if (following !== undefined) {
      context.following = following
      const melody = resolveKruk(item, context, notes[i])
      if (melody) notes[i] = melody
    }
    if (notes[i]) previousLast = lastPitchFromNotes(notes[i])
    if (notes[i] || !isEqualityPitch(item.pitch)) {
      context.previous = previousLast || explicitPitch(item.pitch)
    }
  }
  return notes
}

interface ResolvedParagraph {
  notes: Readonly<NotesMap>
  music?: ParagraphMusic
}

// Paragraphs are immutable. Never cache equality by syllable identity alone:
// the same sign can be reused next to another neighbour after an edit.
const paragraphs = new WeakMap<Paragraph, ResolvedParagraph>()

function resolveParagraph(paragraph: Paragraph): ResolvedParagraph {
  let result = paragraphs.get(paragraph)
  if (!result) {
    result = { notes: Object.freeze(computeParagraphNotes(paragraph)) }
    paragraphs.set(paragraph, result)
  }
  return result
}

export const resolveParagraphNotesMap = (paragraph: Paragraph): Readonly<NotesMap> => (
  Array.isArray(paragraph) ? resolveParagraph(paragraph).notes : {}
)

const NO_NOTES: readonly BravuraNote[] = Object.freeze([])

/** MusicStaff input by syllable index, including empty slots for non-kruki. */
export function resolveParagraphMusic(paragraph: Paragraph): ParagraphMusic {
  if (!Array.isArray(paragraph)) return []
  const result = resolveParagraph(paragraph)
  if (!result.music) {
    const parsed = new Map<string, readonly BravuraNote[]>()
    result.music = paragraph.map((_, index) => {
      const melody = result.notes[index]
      if (!melody) return NO_NOTES
      let notes = parsed.get(melody)
      if (!notes) {
        notes = parseHightsForBravura(melody)
        parsed.set(melody, notes)
      }
      return notes
    })
  }
  return result.music
}

export const resolveNotesData = (syllable?: NoteInput | null): BravuraNote[] => (
  parseHightsForBravura(syllable && resolveNotesString(syllable))
)

export function enrichSyllableWithNotes<T extends MusicSyllable>(
  syllable: T, prevSyllable?: NoteInput | null, nextSyllable?: NoteInput | null,
): T & KrukMusic {
  if (!syllable || syllable.type !== 'KRUK') return syllable
  if (syllable.notes && !isEqualityPitch(syllable.pitch) && !hasRavenstvoOpt(syllable.opts)) return syllable
  const prevNotes = prevSyllable ? resolveNotesString(prevSyllable) : syllable.prevNotes
  const nextNotes = nextSyllable ? resolveNotesString(nextSyllable) : syllable.nextNotes
  const notes = resolveNotesString({
    ...syllable,
    prevNotes,
    prevPitch: prevSyllable ? effectivePitchOf(prevSyllable, prevNotes) : syllable.prevPitch,
    nextNotes,
    nextPitch: nextSyllable ? effectivePitchOf(nextSyllable, nextNotes) : syllable.nextPitch,
  })
  return notes ? { ...syllable, notes } : syllable
}

/** Last KRUK before `index` in a flat paragraph array. */
export const findPreviousKruk = <T extends MusicSyllable>(syllables: readonly T[], index: number): T | null => {
  if (!Array.isArray(syllables) || index == null) return null
  for (let i = index - 1; i >= 0; i -= 1) {
    if (syllables[i]?.type === 'KRUK') return syllables[i]
  }
  return null
}

interface MusicPaper<T extends MusicSyllable> {
  syllables: readonly (readonly (readonly T[])[])[]
  currentPageNum: number
  currentParagraphNum: number
}

/** Last KRUK in the active paragraph of paper state. */
export const getLastKrukFromPaper = <T extends MusicSyllable>(paper?: MusicPaper<T> | null): T | null => {
  const paragraph = paper?.syllables?.[paper.currentPageNum]?.[paper.currentParagraphNum]
  return paragraph ? findPreviousKruk(paragraph, paragraph.length) : null
}
