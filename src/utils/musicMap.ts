export const SMUFL = {
  eighthUp: '\uE1D7',
  quarterUp: '\uE1D5',
  halfUp: '\uE1D3',
  whole: '\uE1D2',
  dot: '\uE1E7',
  flat: '\uE260',
  sharp: '\uE262',
  ledger: '\uE022',
  clef: '\uE050',
  eighthDown: '\uE1D8',
  quarterDown: '\uE1D6',
  halfDown: '\uE1D4',
} as const

type Glyphs = typeof SMUFL

export interface BravuraNote {
  readonly offset: number
  readonly char: Glyphs['eighthUp' | 'eighthDown' | 'quarterUp' | 'quarterDown' | 'halfUp' | 'halfDown' | 'whole']
  readonly accidental: Glyphs['flat' | 'sharp'] | null
  readonly ledgers: readonly number[]
  readonly dot: Glyphs['dot'] | null
  readonly isDown: boolean
}

/**
 * Offsets for standard treble clef (bottom line = E/Ми = 0).
 * kruk2 stores pitches with Ут on the bottom line; we shift by -2 so
 * Ми→line 1, Соль→line 2 (G clef line).
 */
export const PITCH_CONFIG = {
  E: { offset: -7 }, // ми малой октавы (E3)
  F: { offset: -6 }, // фа малой октавы (F3)
  G: { offset: -5 }, // соль малой / Ут низкое (G3)
  N: { offset: -4 }, // ля малой / Ре низкое (A3)
  h: { offset: -3 }, // си малой / Ми низкое (B3)
  g: { offset: -2 }, // Ут (C4)
  n: { offset: -1 }, // Ре
  s: { offset: 0 }, // Ми (bottom line)
  m: { offset: 1 }, // Фа (первая)
  p: { offset: 2 }, // Соль (G line, первая)
  v: { offset: 3.2 }, // Ля
  M: { offset: 4.2 },
  P: { offset: 5.3 },
  V: { offset: 6.4 },
} as const

export type PitchLetter = keyof typeof PITCH_CONFIG

const CYRILLIC: Readonly<Record<string, PitchLetter | undefined>> = {
  Е: 'E', Ф: 'F', Г: 'G', Н: 'N', ц: 'h', г: 'g', н: 'n', с: 's', м: 'm',
  п: 'p', в: 'v', М: 'M', П: 'P', В: 'V',
}

function isPitchLetter(ch: string): ch is PitchLetter {
  return Object.hasOwn(PITCH_CONFIG, ch)
}

export function normalizePitchLetter(ch: string): PitchLetter | undefined {
  return isPitchLetter(ch) ? ch : CYRILLIC[ch]
}

const getLedgerLines = (offset: number): readonly number[] => {
  const lines: number[] = []
  const val = Math.floor(offset)
  // Below the staff (bottom line = 0)
  if (val <= -2) {
    for (let p = -2; p >= val; p -= 2) {
      lines.push(p)
    }
  }
  // Above the staff (top line = 8)
  if (val >= 10) {
    for (let p = 10; p <= val; p += 2) {
      lines.push(p)
    }
  }
  return Object.freeze(lines)
}

const ledgerLines = Object.fromEntries<readonly number[]>(
  Object.values(PITCH_CONFIG).map(({ offset }) => [offset, getLedgerLines(offset)] as const),
)

/**
 * Parse kruk2 melodic transcription (e.g. "н1с1м2") into Bravura note descriptors.
 * Duration: ! = eighth, 1 = quarter, 2 = half, 3 = dotted half, 4 = whole, 5 = dotted quarter.
 */
export const parseHightsForBravura = (hightsString?: string | null): BravuraNote[] => {
  const notes: BravuraNote[] = []
  if (!hightsString || typeof hightsString !== 'string') return notes

  // Cyrillic н, like Latin n, can also mark an explicit natural.
  const re = /([a-zA-ZЕФГНцгнсмпвМПВ])([#bnн])?([!1-6])/g
  let match
  while ((match = re.exec(hightsString)) !== null) {
    const letter = normalizePitchLetter(match[1])
    if (!letter) continue
    const { offset } = PITCH_CONFIG[letter]
    const accidental = match[2]
    const duration = match[3]
    const isDown = offset > 4
    let char: BravuraNote['char']
    if (duration === '!') char = isDown ? SMUFL.eighthDown : SMUFL.eighthUp
    else if (duration === '2' || duration === '3') char = isDown ? SMUFL.halfDown : SMUFL.halfUp
    else if (duration === '4') char = SMUFL.whole
    else char = isDown ? SMUFL.quarterDown : SMUFL.quarterUp

    const flat = accidental === 'b' || (letter === 'M' && !accidental)
    notes.push({
      offset,
      char,
      accidental: flat ? SMUFL.flat : accidental === '#' ? SMUFL.sharp : null,
      ledgers: ledgerLines[offset],
      dot: duration === '3' || duration === '5' ? SMUFL.dot : null,
      isDown,
    })
  }
  return notes
}
