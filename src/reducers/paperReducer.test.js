import paperReducer from './paperReducer'
import { addComposition, addParagraph, deleteParagraph } from '../actions'
import {
  ADD_SYLLABLE,
  REMOVE_SYLLABLE_BY_INDEX,
  ADD_PAGE,
  REMOVE_PAGE,
  REDO,
  CHANGE_PAGE,
  SET_SYLLABLES,
  TOGGLE_SHOW_PAGINATION,
  TOGGLE_SHOW_DVOEZNAMENNIK,
  UNDO,
  SET_SELECTION,
  COPY_SELECTION,
  CUT_SELECTION,
  PASTE_CLIPBOARD,
  DELETE_SELECTION,
  EXTEND_SELECTION,
} from '../constants/'

const baseState = {
  syllables: [[[]]],
  currentPageNum: 0,
  currentParagraphNum: 0,
  showPagination: true,
  showDvoeznamennik: true,
  caretIndex: null,
  showModalDeletePage: false,
}

describe('paperReducer', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('returns initial-shaped state for unknown action', () => {
    const state = paperReducer(baseState, { type: '@@INIT' })
    expect(state.syllables).toEqual(baseState.syllables)
  })

  it('ADD_SYLLABLE appends to current paragraph', () => {
    const syllable = { type: 'KRUK', value: 'a', text: 'а' }
    const state = paperReducer(baseState, { type: ADD_SYLLABLE, payload: syllable })
    expect(state.syllables[0][0]).toEqual([syllable])
    expect(state.caretIndex).toBe(1)
  })

  it('ADD_SYLLABLE inserts at caretIndex', () => {
    const start = {
      ...baseState,
      syllables: [[[
        { type: 'KRUK', value: 'a', text: 'а' },
        { type: 'KRUK', value: 'c', text: 'в' },
      ]]],
      caretIndex: 1,
    }
    const mid = { type: 'KRUK', value: 'b', text: 'б' }
    const state = paperReducer(start, { type: ADD_SYLLABLE, payload: mid })
    expect(state.syllables[0][0].map(s => s.value)).toEqual(['a', 'b', 'c'])
    expect(state.caretIndex).toBe(2)
  })

  it('REMOVE_SYLLABLE_BY_INDEX removes item', () => {
    const start = {
      ...baseState,
      syllables: [[
        [
          { type: 'KRUK', value: 'a', text: 'а' },
          { type: 'KRUK', value: 'b', text: 'б' },
        ],
      ]],
      caretIndex: 1,
    }
    const state = paperReducer(start, { type: REMOVE_SYLLABLE_BY_INDEX, payload: { index: 0 } })
    expect(state.syllables[0][0]).toHaveLength(1)
    expect(state.syllables[0][0][0].value).toBe('b')
    expect(state.caretIndex).toBe(0)
  })

  it('creates an editable paragraph immediately and undoes its creation separately from Enter', () => {
    const title = { type: 'TEXT', text: 'А' }
    const start = { ...baseState, syllables: [[[title]]], caretIndex: 1 }
    const added = paperReducer(start, addParagraph())
    const br = { type: 'BREAK' }
    const entered = paperReducer(added, { type: ADD_SYLLABLE, payload: br })
    expect(entered.syllables).toEqual([[[title], [br]]])
    const empty = paperReducer(entered, { type: UNDO })
    expect(empty).toMatchObject({ syllables: [[[title], []]], currentParagraphNum: 1, caretIndex: 0 })
    expect(paperReducer(empty, { type: UNDO })).toMatchObject({
      syllables: start.syllables, currentParagraphNum: 0, caretIndex: 1,
    })
  })

  it('keeps an insertion point after deleting the last paragraph and reopening a legacy empty sheet', () => {
    const start = { ...baseState, syllables: [[[{ type: 'TEXT', text: 'А' }]]] }
    const removed = paperReducer(start, deleteParagraph(0))
    const loaded = paperReducer(start, { type: SET_SYLLABLES, payload: [[]] })
    for (const paper of [removed, loaded]) {
      expect(paper.syllables[paper.currentPageNum][paper.currentParagraphNum]).toEqual([])
      expect(paperReducer(paper, addParagraph()).currentParagraphNum).toBe(1)
    }
    expect(paperReducer(removed, { type: UNDO }).syllables).toEqual(start.syllables)
  })

  it('ADD_PAGE / CHANGE_PAGE update navigation', () => {
    let state = paperReducer(baseState, { type: ADD_PAGE })
    expect(state.syllables).toHaveLength(2)
    expect(state.currentPageNum).toBe(1)
    state = paperReducer(state, { type: CHANGE_PAGE, payload: 0 })
    expect(state.currentPageNum).toBe(0)
  })

  it('SET_SYLLABLES replaces document', () => {
    const pages = [[[{ type: 'KRUK', value: 'x', text: 'х' }]]]
    const state = paperReducer(baseState, { type: SET_SYLLABLES, payload: pages })
    expect(state.syllables).toEqual(pages)
  })

  it('SET_SYLLABLES clamps page/paragraph cursors', () => {
    const start = {
      ...baseState,
      currentPageNum: 5,
      currentParagraphNum: 3,
    }
    const pages = [[[{ type: 'KRUK', value: 'x', text: 'х' }]]]
    const state = paperReducer(start, { type: SET_SYLLABLES, payload: pages })
    expect(state.currentPageNum).toBe(0)
    expect(state.currentParagraphNum).toBe(0)
  })

  it('TOGGLE_SHOW_PAGINATION flips flag', () => {
    const state = paperReducer(baseState, { type: TOGGLE_SHOW_PAGINATION })
    expect(state.showPagination).toBe(false)
  })

  it('TOGGLE_SHOW_DVOEZNAMENNIK flips the flag and supports undo', () => {
    const on = paperReducer(baseState, { type: TOGGLE_SHOW_DVOEZNAMENNIK })
    expect(on.showDvoeznamennik).toBe(false)
    expect(paperReducer(on, { type: UNDO }).showDvoeznamennik).toBe(true)
    const off = paperReducer(on, { type: TOGGLE_SHOW_DVOEZNAMENNIK })
    expect(off.showDvoeznamennik).toBe(true)
  })

  it('undoes and redoes a whole composition at the caret and invalidates redo after editing', () => {
    const a = { type: 'TEXT', text: 'А' }
    const start = { ...baseState, syllables: [[[a, a]]], caretIndex: 1 }
    const inserted = paperReducer(start, addComposition({ value: ['X', 'Y'], valueNotes: ['н1', 'м2'] }))
    expect(inserted.syllables[0][0].map(item => item.notes || item.text)).toEqual(['А', 'н1', 'м2', 'А'])
    expect(inserted.caretIndex).toBe(3)
    const undone = paperReducer(inserted, { type: UNDO })
    expect(undone.syllables).toEqual(start.syllables)
    expect(undone.caretIndex).toBe(1)
    expect(paperReducer(undone, { type: REDO }).syllables).toEqual(inserted.syllables)
    const edited = paperReducer(undone, { type: ADD_SYLLABLE, payload: a })
    expect(paperReducer(edited, { type: REDO }).syllables).toEqual([[[a, a, a]]])
  })

  it('deletes only the selected automatic sheet and restores the entire passage on undo', () => {
    const line = ['А', 'Б', 'В', 'Г'].map(text => ({ type: 'TEXT', text }))
    const start = { ...baseState, syllables: [[line], [[]]] }
    const removed = paperReducer(start, { type: REMOVE_PAGE, payload: {
      pageIndex: 0, sheet: [{ paragraphIndex: 0, start: 1, end: 3 }],
    } })
    expect(removed.syllables).toEqual([[[line[0], line[3]]], [[]]])
    expect(paperReducer(removed, { type: UNDO }).syllables).toEqual(start.syllables)
  })

  it('selects the appended page when adding from the middle and keeps the active sheet on earlier deletion', () => {
    const start = { ...baseState, syllables: [[[]], [[]], [[]]], currentPageNum: 1, caretIndex: 1 }
    const added = paperReducer(start, { type: ADD_PAGE })
    expect(added.currentPageNum).toBe(3)
    const item = { type: 'TEXT', text: 'Новый лист' }
    const written = paperReducer(added, { type: ADD_SYLLABLE, payload: item })
    const removed = paperReducer(written, { type: REMOVE_PAGE, payload: 0 })
    expect(removed.currentPageNum).toBe(2)
    expect(removed.syllables[2][0]).toEqual([item])
  })

  it('keeps an editable page when removing the first, last or only sheet', () => {
    const a = { type: 'TEXT', text: 'А' }
    const b = { type: 'TEXT', text: 'Б' }
    const start = { ...baseState, syllables: [[[a]], [[b]]], caretIndex: 1 }
    const first = paperReducer(start, { type: REMOVE_PAGE, payload: 0 })
    expect(first.currentPageNum).toBe(0)
    expect(first.syllables).toEqual([[[b]]])
    expect(first.caretIndex).toBeNull()
    const last = paperReducer({ ...start, currentPageNum: 1 }, { type: REMOVE_PAGE, payload: 1 })
    expect(last.currentPageNum).toBe(0)
    expect(last.syllables).toEqual([[[a]]])
    const empty = paperReducer(first, { type: REMOVE_PAGE, payload: 0 })
    expect(paperReducer(empty, { type: ADD_SYLLABLE, payload: a }).syllables).toEqual([[[a]]])
    expect(paperReducer(empty, { type: UNDO }).syllables).toEqual([[[b]]])
  })

  it('undoes deletion of the last sign and its paragraph in a single step', () => {
    const a = { type: 'TEXT', text: 'А' }
    const start = { ...baseState, syllables: [[[a], [a]]], currentParagraphNum: 1 }
    const removed = paperReducer(start, { type: REMOVE_SYLLABLE_BY_INDEX, payload: { index: 0 } })
    expect(removed.syllables).toEqual([[[a]]])
    expect(removed.currentParagraphNum).toBe(0)
    expect(paperReducer(removed, { type: UNDO }).syllables).toEqual([[[a], [a]]])
  })

  it('UNDO restores previous syllables after ADD_SYLLABLE', () => {
    const syllable = { type: 'KRUK', value: 'a', text: 'а' }
    const withItem = paperReducer(baseState, { type: ADD_SYLLABLE, payload: syllable })
    expect(withItem.syllables[0][0]).toHaveLength(1)
    expect(withItem.past).toHaveLength(1)
    const undone = paperReducer(withItem, { type: UNDO })
    expect(undone.syllables[0][0]).toHaveLength(0)
    expect(undone.past).toHaveLength(0)
  })

  it('SET_SYLLABLES with skipHistory does not push past', () => {
    const pages = [[[{ type: 'KRUK', value: 'x', text: 'х' }]]]
    const state = paperReducer(baseState, {
      type: SET_SYLLABLES,
      payload: pages,
      meta: { skipHistory: true },
    })
    expect(state.syllables).toEqual(pages)
    expect(state.past || []).toHaveLength(0)
  })

  it('copy / cut / paste selection range', () => {
    const a = { type: 'KRUK', value: 'a', text: 'а' }
    const b = { type: 'KRUK', value: 'b', text: 'б' }
    const c = { type: 'KRUK', value: 'c', text: 'в' }
    let state = {
      ...baseState,
      syllables: [[[a, b, c]]],
      caretIndex: 3,
      past: [],
      selection: null,
      clipboard: null,
    }
    state = paperReducer(state, {
      type: SET_SELECTION,
      payload: {
        pageIndex: 0, paragraphIndex: 0, anchor: 0, focus: 2,
      },
    })
    expect(state.selection.start).toBe(0)
    expect(state.selection.end).toBe(2)

    state = paperReducer(state, { type: COPY_SELECTION })
    expect(state.clipboard).toEqual([a, b])
    expect(state.syllables[0][0]).toHaveLength(3)

    state = paperReducer(state, {
      type: SET_SELECTION,
      payload: {
        pageIndex: 0, paragraphIndex: 0, anchor: 0, focus: 2,
      },
    })
    state = paperReducer(state, { type: CUT_SELECTION })
    expect(state.syllables[0][0]).toEqual([c])
    expect(state.clipboard).toEqual([a, b])
    expect(state.caretIndex).toBe(0)
    expect(state.selection).toBe(null)

    state = paperReducer(state, { type: PASTE_CLIPBOARD })
    expect(state.syllables[0][0].map(s => s.value)).toEqual(['a', 'b', 'c'])
    expect(state.caretIndex).toBe(2)
  })

  it('DELETE_SELECTION removes range without clipboard', () => {
    const a = { type: 'KRUK', value: 'a', text: 'а' }
    const b = { type: 'KRUK', value: 'b', text: 'б' }
    let state = {
      ...baseState,
      syllables: [[[a, b]]],
      caretIndex: 2,
      past: [],
      selection: null,
      clipboard: null,
    }
    state = paperReducer(state, {
      type: SET_SELECTION,
      payload: {
        pageIndex: 0, paragraphIndex: 0, anchor: 0, focus: 1,
      },
    })
    state = paperReducer(state, { type: DELETE_SELECTION })
    expect(state.syllables[0][0]).toEqual([b])
    expect(state.clipboard).toBe(null)
    expect(state.caretIndex).toBe(0)
  })

  it('EXTEND_SELECTION sets caret and selection together', () => {
    const a = { type: 'KRUK', value: 'a', text: 'а' }
    const b = { type: 'KRUK', value: 'b', text: 'б' }
    const start = {
      ...baseState,
      syllables: [[[a, b]]],
      caretIndex: 0,
      past: [],
      selection: null,
    }
    const state = paperReducer(start, {
      type: EXTEND_SELECTION,
      payload: {
        pageIndex: 0, paragraphIndex: 0, caretIndex: 2, anchor: 0,
      },
    })
    expect(state.caretIndex).toBe(2)
    expect(state.selection).toEqual({
      pageIndex: 0,
      paragraphIndex: 0,
      anchor: 0,
      focus: 2,
      start: 0,
      end: 2,
    })
  })
})
