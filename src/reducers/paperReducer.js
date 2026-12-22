import { dropRight, isNil, clone } from 'lodash'
import {
  ADD_SYLLABLE,
  CHANGE_SYLLABLE,
  SET_SYLLABLES,
  REMOVE_LAST_SYLLABLE,
  REMOVE_SYLLABLE_BY_INDEX,
  REPEAT_SYLLABLE_BY_INDEX,
  SHOW_MODAL_INSERT,
  SHOW_MODAL_EDIT,
  HIDE_MODAL,
  INSERT_SYLLABLE,
  SHOW_MODAL_EDIT_TEXT,
  HIDE_MODAL_EDIT_TEXT,
  EDIT_TEXT,
  ADD_PAGE,
  CHANGE_PAGE,
  REMOVE_PAGE,
  ADD_PARAGRAPH,
  DELETE_PARAGRAPH,
  HIDE_MODAL_DELETE_PARAGRAPH,
  SHOW_MODAL_DELETE_PARAGRAPH,
  SET_PAPER_STYLE,
  SET_STORAGE_ERROR,
  TOGGLE_SHOW_PAGINATION,
  TOGGLE_SHOW_DVOEZNAMENNIK,
  SET_INSERT_CARET,
  TOGGLE_MODAL_DELETE_PAGE,
  UNDO,
  REDO,
  ADD_COMPOSITION,
  SET_SELECTION,
  CLEAR_SELECTION,
  EXTEND_SELECTION,
  COPY_SELECTION,
  CUT_SELECTION,
  PASTE_CLIPBOARD,
  DELETE_SELECTION,
} from '../constants/'
import { DEFAULT_PAPER_STYLE } from '../utils/documentFormat'
import { withoutSheet } from '../utils/sheetLayout'

const HISTORY_LIMIT = 50

const UNDOABLE = {
  [ADD_COMPOSITION]: true,
  [SET_PAPER_STYLE]: true,
  [TOGGLE_SHOW_PAGINATION]: true,
  [ADD_SYLLABLE]: true,
  [REMOVE_LAST_SYLLABLE]: true,
  [REMOVE_SYLLABLE_BY_INDEX]: true,
  [REPEAT_SYLLABLE_BY_INDEX]: true,
  [INSERT_SYLLABLE]: true,
  [CHANGE_SYLLABLE]: true,
  [EDIT_TEXT]: true,
  [SET_SYLLABLES]: true,
  [ADD_PAGE]: true,
  [REMOVE_PAGE]: true,
  [ADD_PARAGRAPH]: true,
  [DELETE_PARAGRAPH]: true,
  [TOGGLE_SHOW_DVOEZNAMENNIK]: true,
  [CUT_SELECTION]: true,
  [PASTE_CLIPBOARD]: true,
  [DELETE_SELECTION]: true,
}

export const normalizeSelection = (selection) => {
  if (!selection) return null
  const {
    pageIndex, paragraphIndex, anchor, focus,
  } = selection
  if (pageIndex == null || paragraphIndex == null || anchor == null || focus == null) {
    return null
  }
  const start = Math.min(anchor, focus)
  const end = Math.max(anchor, focus)
  if (start === end) return null
  return {
    pageIndex, paragraphIndex, anchor, focus, start, end,
  }
}

// Edits replace only the changed page and paragraph. History shares the rest.
const takeSnapshot = state => ({
  documentId: state.documentId,
  name: state.name,
  syllables: state.syllables,
  showDvoeznamennik: state.showDvoeznamennik,
  showPagination: state.showPagination,
  paperStyle: state.paperStyle,
  currentPageNum: state.currentPageNum,
  currentParagraphNum: state.currentParagraphNum,
  caretIndex: state.caretIndex,
})

const pushPast = (state) => {
  const past = Array.isArray(state.past) ? state.past.slice() : []
  past.push(takeSnapshot(state))
  if (past.length > HISTORY_LIMIT) past.shift()
  return past
}

const getSelectionSlice = (state) => {
  const sel = normalizeSelection(state.selection)
  if (!sel) return null
  const page = state.syllables[sel.pageIndex]
  const para = page && page[sel.paragraphIndex]
  if (!Array.isArray(para) || sel.start < 0 || sel.end > para.length) return null
  return {
    sel,
    items: para.slice(sel.start, sel.end),
  }
}

function removeRange(syllables, pageIndex, paragraphIndex, start, end) {
  const pages = syllables.slice()
  const page = pages[pageIndex].slice()
  pages[pageIndex] = page
  const para = page[paragraphIndex].slice()
  para.splice(start, end - start)
  if (!para.length && page.length > 1) {
    page.splice(paragraphIndex, 1)
  } else {
    page[paragraphIndex] = para
  }
  return {
    syllables: pages,
    currentPageNum: pageIndex,
    currentParagraphNum: Math.min(paragraphIndex, page.length - 1),
    caretIndex: para.length ? start : null,
  }
}

const initialState = {
  documentId: null,
  name: null,
  future: [],
  syllables: [[[]]],
  currentPageNum: 0,
  currentParagraphNum: 0,
  showPagination: true,
  showDvoeznamennik: true,
  paperStyle: DEFAULT_PAPER_STYLE,
  storageError: null,
  caretIndex: null,
  showModalDeletePage: false,
  past: [],
  selection: null,
  clipboard: null,
}

const paperReduceCore = (state = initialState, action) => {
  const { syllables, currentPageNum, currentParagraphNum } = state
  const currentPageSyllables = state.syllables[currentPageNum] // current page
  let currentParagraph = []
  if (!isNil(currentPageSyllables)) {
    currentParagraph = currentPageSyllables[currentParagraphNum]
  }


  switch (action.type) {
    case ADD_COMPOSITION:
    case ADD_SYLLABLE: {
      const raw = action.payload || {}
      // Support { syllable, pageIndex, paragraphIndex, caretIndex } or plain syllable
      const hasNested = raw.syllable && typeof raw.syllable === 'object'
      const items = action.type === ADD_COMPOSITION ? raw : [hasNested ? raw.syllable : raw]
      if (!items.length) return state
      const pageIdx = hasNested && raw.pageIndex != null ? raw.pageIndex : currentPageNum
      const paraIdx = hasNested && raw.paragraphIndex != null ? raw.paragraphIndex : currentParagraphNum
      const page = syllables[pageIdx]
      const para = page && page[paraIdx]
      const base = isNil(para) ? [] : Array.from(para)
      const len = base.length
      let at = hasNested && raw.caretIndex != null ? raw.caretIndex : state.caretIndex
      if (isNil(at) || at < 0 || at > len) {
        at = len
      }
      base.splice(at, 0, ...items)
      const newSyllables = Array.from(syllables)
      if (!newSyllables[pageIdx]) {
        newSyllables[pageIdx] = []
      } else {
        newSyllables[pageIdx] = Array.from(newSyllables[pageIdx] || [])
      }
      // Ensure paragraph slot exists
      while (newSyllables[pageIdx].length <= paraIdx) {
        newSyllables[pageIdx].push([])
      }
      newSyllables[pageIdx][paraIdx] = base
      return {
        ...state,
        syllables: newSyllables,
        currentPageNum: pageIdx,
        currentParagraphNum: paraIdx,
        caretIndex: at + items.length,
      }
    }

    case REMOVE_LAST_SYLLABLE: {
      const paragraphDropRight = dropRight(currentParagraph)
      const newSyllables = Array.from(syllables)
      newSyllables[currentPageNum] = Array.from(newSyllables[currentPageNum] || [])
      newSyllables[currentPageNum][currentParagraphNum] = paragraphDropRight
      return {
        ...state,
        syllables: newSyllables,
      }
    }

    case REMOVE_SYLLABLE_BY_INDEX: {
      const payload = action.payload || {}
      const index = typeof action.payload === 'number' ? action.payload : payload.index
      const pageIdx = payload.pageIndex != null ? payload.pageIndex : currentPageNum
      const paraIdx = payload.paragraphIndex != null ? payload.paragraphIndex : currentParagraphNum
      const page = syllables[pageIdx]
      const para = page && page[paraIdx]
      if (index == null || !Array.isArray(para) || !para[index]) {
        return state
      }
      return { ...state, ...removeRange(syllables, pageIdx, paraIdx, index, index + 1) }
    }

    case REPEAT_SYLLABLE_BY_INDEX: {
      const index = action.payload
      const syllableToRepeat = clone(currentParagraph[index])
      // make new array with repeated syllable
      const newSyllablesWithRepeat = [...currentParagraph, syllableToRepeat]
      const newSyllables = Array.from(syllables)
      newSyllables[currentPageNum] = Array.from(newSyllables[currentPageNum] || [])
      newSyllables[currentPageNum][currentParagraphNum] = newSyllablesWithRepeat
      return {
        ...state,
        syllables: newSyllables,
      }
    }

    case SHOW_MODAL_EDIT: {
      const editableSyllable = action.payload
      return {
        ...state,
        showModalEdit: true,
        editableSyllable,
      }
    }

    case SHOW_MODAL_INSERT: {
      const indexToInsert = action.payload
      return {
        ...state,
        showModalEdit: true,
        indexToInsert,
      }
    }

    case HIDE_MODAL: {
      return {
        ...state,
        showModalEdit: false,
        editableSyllable: null,
        indexToInsert: null,
      }
    }

    case SHOW_MODAL_EDIT_TEXT : {
      const indexOfEditableText = action.payload
      return {
        ...state,
        showModalEditText: true,
        indexOfEditableText,
      }
    }

    case HIDE_MODAL_EDIT_TEXT : {
      return {
        ...state,
        showModalEditText: false,
        indexOfEditableText: null,

      }
    }

    case INSERT_SYLLABLE: {
      const { index, syllable } = action.payload
      const currentParagraphWithInsert = Array.from(currentParagraph)
      const afterIndex = parseInt(index, 10) + 1
      currentParagraphWithInsert.splice(afterIndex, 0, syllable)
      const newSyllables = Array.from(syllables)
      newSyllables[currentPageNum] = Array.from(newSyllables[currentPageNum] || [])
      newSyllables[currentPageNum][currentParagraphNum] = currentParagraphWithInsert

      return {
        ...state,
        syllables: newSyllables,
        caretIndex: afterIndex + 1,
      }
    }

    case CHANGE_SYLLABLE: {
      const { indexOfChangingSyllable, syllable } = action.payload
      const currentParagraphWithChange = Array.from(currentParagraph)
      currentParagraphWithChange[indexOfChangingSyllable] = syllable
      const newSyllables = Array.from(syllables)
      newSyllables[currentPageNum] = Array.from(newSyllables[currentPageNum] || [])
      newSyllables[currentPageNum][currentParagraphNum] = currentParagraphWithChange

      return {
        ...state,
        syllables: newSyllables,
      }
    }

    case EDIT_TEXT: {
      const payload = action.payload || {}
      const newText = payload.text
      const editIndex = payload.index != null ? payload.index : state.indexOfEditableText
      const pageIdx = payload.pageIndex != null ? payload.pageIndex : currentPageNum
      const paraIdx = payload.paragraphIndex != null ? payload.paragraphIndex : currentParagraphNum
      const page = syllables[pageIdx]
      const para = page && page[paraIdx]
      if (editIndex == null || !Array.isArray(para) || !para[editIndex]) {
        return {
          ...state,
          showModalEditText: false,
          indexOfEditableText: null,
        }
      }

      const newSyllables = Array.from(syllables)
      newSyllables[pageIdx] = Array.from(page)
      const nextPara = Array.from(para)
      nextPara[editIndex] = { ...para[editIndex], text: newText == null ? '' : newText }
      newSyllables[pageIdx][paraIdx] = nextPara
      return {
        ...state,
        syllables: newSyllables,
        currentPageNum: pageIdx,
        currentParagraphNum: paraIdx,
        showModalEditText: false,
        indexOfEditableText: null,
      }
    }

    case SET_STORAGE_ERROR:
      return { ...state, storageError: action.payload }

    case SET_PAPER_STYLE: {
      const { name, value } = action.payload
      return { ...state, paperStyle: { ...state.paperStyle, [name]: value } }
    }

    case SET_SYLLABLES: {
      const pages = action.payload.length ? action.payload : [[[]]]
      // Older saves can contain a sheet whose last paragraph was deleted.
      const syllablesForSetting = pages.some(page => !page.length)
        ? pages.map(page => page.length ? page : [[]]) : pages
      const meta = action.meta || {}
      if (meta.document) {
        const { paperStyle, showPagination, showDvoeznamennik } = meta.document
        return {
          ...state,
          documentId: meta.document.documentId ?? null,
          name: meta.document.name ?? null,
          paperStyle: { ...DEFAULT_PAPER_STYLE, ...paperStyle },
          showPagination: showPagination == null ? state.showPagination : showPagination,
          showDvoeznamennik: showDvoeznamennik == null ? state.showDvoeznamennik : showDvoeznamennik,
          syllables: syllablesForSetting,
          currentPageNum: 0,
          currentParagraphNum: 0,
          caretIndex: null,
          selection: null,
        }
      }
      const clampedPage = Math.min(currentPageNum, syllablesForSetting.length - 1)
      const page = syllablesForSetting[clampedPage]
      const paraCount = Array.isArray(page) ? page.length : 0
      const clampedPara = paraCount === 0
        ? 0
        : Math.min(currentParagraphNum, paraCount - 1)
      const para = paraCount > 0 ? page[clampedPara] : null
      let nextCaret = state.caretIndex
      if (nextCaret != null && Array.isArray(para)) {
        nextCaret = Math.max(0, Math.min(nextCaret, para.length))
      } else if (!Array.isArray(para)) {
        nextCaret = null
      }
      return {
        ...state,
        syllables: syllablesForSetting,
        currentPageNum: clampedPage,
        currentParagraphNum: clampedPara,
        caretIndex: nextCaret,
        selection: null,
      }
    }

    case ADD_PAGE:
      return {
        ...state,
        currentPageNum: syllables.length,
        syllables: [...syllables, [[]]],
        currentParagraphNum: 0,
        caretIndex: null,
      }

    case CHANGE_PAGE: {
      const pageIndex = action.payload
      if (pageIndex === currentPageNum || !syllables[pageIndex]) return state
      return {
        ...state,
        currentPageNum: pageIndex,
        currentParagraphNum: 0,
        selection: null,
        caretIndex: null,
      }
    }

    case ADD_PARAGRAPH: {
      const pages = syllables.slice()
      pages[currentPageNum] = [...currentPageSyllables, []]
      return {
        ...state,
        syllables: pages,
        currentParagraphNum: currentPageSyllables.length,
        caretIndex: 0,
      }
    }

    case SET_INSERT_CARET: {
      const { pageIndex, paragraphIndex, caretIndex } = action.payload
      return {
        ...state,
        currentPageNum: pageIndex,
        currentParagraphNum: paragraphIndex,
        caretIndex,
        selection: null,
      }
    }

    case REMOVE_PAGE: {
      const { pageIndex, sheet } = typeof action.payload === 'number'
        ? { pageIndex: action.payload } : action.payload
      if (!syllables[pageIndex]) return state
      const pages = syllables.slice()
      if (sheet) {
        pages[pageIndex] = withoutSheet(pages[pageIndex], sheet)
        return {
          ...state,
          syllables: pages,
          currentPageNum: pageIndex,
          currentParagraphNum: Math.min(sheet[0].paragraphIndex, Math.max(0, pages[pageIndex].length - 1)),
          caretIndex: null,
        }
      }
      pages.splice(pageIndex, 1)
      if (!pages.length) pages.push([[]])
      const active = pageIndex === currentPageNum
      const target = pageIndex < currentPageNum ? currentPageNum - 1 : currentPageNum
      return {
        ...state,
        syllables: pages,
        currentPageNum: Math.min(target, pages.length - 1),
        currentParagraphNum: active ? 0 : currentParagraphNum,
        caretIndex: active ? null : state.caretIndex,
      }
    }

    case DELETE_PARAGRAPH: {
      const paragraphIndex = action.payload
      const newSyllables = Array.from(syllables)
      const page = Array.isArray(newSyllables[currentPageNum])
        ? Array.from(newSyllables[currentPageNum])
        : []
      page.splice(paragraphIndex, 1)
      if (!page.length) page.push([])
      newSyllables[currentPageNum] = page

      const nextPara = paragraphIndex < currentParagraphNum
        ? currentParagraphNum - 1 : Math.min(currentParagraphNum, page.length - 1)

      return {
        ...state,
        syllables: newSyllables,
        currentParagraphNum: nextPara,
        caretIndex: null,
      }
    }

    case SHOW_MODAL_DELETE_PARAGRAPH: {
      const indexOfDeletingParagraph = action.payload
      return {
        ...state,
        showModalDeleteParagraph: true,
        indexOfDeletingParagraph,
      }
    }

    case HIDE_MODAL_DELETE_PARAGRAPH: {
      return {
        ...state,
        showModalDeleteParagraph: false,
        indexOfDeletingParagraph: null,

      }
    }

    case TOGGLE_SHOW_PAGINATION:
      return { ...state, showPagination: !state.showPagination }

    case TOGGLE_SHOW_DVOEZNAMENNIK:
      return { ...state, showDvoeznamennik: !state.showDvoeznamennik }

    case TOGGLE_MODAL_DELETE_PAGE: {
      const indexOfDeletingPage = action.payload
      if (state.showModalDeletePage) {
        return {
          ...state,
          showModalDeletePage: false,
          indexOfDeletingPage: null,
        }
      }
      return {
        ...state,
        showModalDeletePage: true,
        indexOfDeletingPage,
      }
    }

    case SET_SELECTION: {
      return {
        ...state,
        selection: normalizeSelection(action.payload),
      }
    }

    case CLEAR_SELECTION: {
      return {
        ...state,
        selection: null,
      }
    }

    case EXTEND_SELECTION: {
      const {
        pageIndex, paragraphIndex, caretIndex, anchor,
      } = action.payload || {}
      const sameSelection = state.selection?.pageIndex === pageIndex
        && state.selection.paragraphIndex === paragraphIndex
      const sameCaret = currentPageNum === pageIndex && currentParagraphNum === paragraphIndex
      const start = (sameSelection ? state.selection.anchor : null)
        ?? (sameCaret ? state.caretIndex : null) ?? (caretIndex - 1)
      return {
        ...state,
        currentPageNum: pageIndex,
        currentParagraphNum: paragraphIndex,
        caretIndex,
        selection: normalizeSelection({
          pageIndex,
          paragraphIndex,
          anchor: anchor ?? start,
          focus: caretIndex,
        }),
      }
    }

    case COPY_SELECTION: {
      const packed = getSelectionSlice(state)
      if (!packed) return state
      return {
        ...state,
        clipboard: packed.items,
      }
    }

    case CUT_SELECTION:
    case DELETE_SELECTION: {
      const packed = getSelectionSlice(state)
      if (!packed) return state
      const { sel, items } = packed
      return {
        ...state,
        ...removeRange(syllables, sel.pageIndex, sel.paragraphIndex, sel.start, sel.end),
        clipboard: action.type === CUT_SELECTION ? items : state.clipboard,
        selection: null,
      }
    }

    case PASTE_CLIPBOARD: {
      const clip = state.clipboard
      if (!Array.isArray(clip) || !clip.length) return state
      const pageIdx = currentPageNum
      const paraIdx = currentParagraphNum
      const page = syllables[pageIdx]
      const para = page && page[paraIdx]
      const base = isNil(para) ? [] : Array.from(para)
      let at = state.caretIndex
      if (isNil(at) || at < 0 || at > base.length) at = base.length
      const insert = clip.map(item => ({ ...item }))
      const nextPara = base.slice(0, at).concat(insert, base.slice(at))
      const newSyllables = Array.from(syllables)
      if (!newSyllables[pageIdx]) newSyllables[pageIdx] = []
      else newSyllables[pageIdx] = Array.from(newSyllables[pageIdx] || [])
      while (newSyllables[pageIdx].length <= paraIdx) {
        newSyllables[pageIdx].push([])
      }
      newSyllables[pageIdx][paraIdx] = nextPara
      return {
        ...state,
        syllables: newSyllables,
        currentPageNum: pageIdx,
        currentParagraphNum: paraIdx,
        caretIndex: at + insert.length,
        selection: null,
      }
    }

    case UNDO:
    case REDO: {
      const undoing = action.type === UNDO
      const source = undoing ? 'past' : 'future'
      const destination = undoing ? 'future' : 'past'
      const history = state[source]
      if (!history?.length) return state
      return {
        ...state,
        ...history[history.length - 1],
        [source]: history.slice(0, -1),
        [destination]: [...(state[destination] || []), takeSnapshot(state)],
        selection: null,
      }
    }

    default:
      return state
  }
}

export default (state = initialState, action) => {
  const next = paperReduceCore(state, action)
  if (next === state) return state

  const skipHistory = action.meta && action.meta.skipHistory
  const canUndo = UNDOABLE[action.type] && !skipHistory
  const changedDoc = next.syllables !== state.syllables
    || next.paperStyle !== state.paperStyle
    || next.showPagination !== state.showPagination
    || next.showDvoeznamennik !== state.showDvoeznamennik
    || next.currentPageNum !== state.currentPageNum
    || next.currentParagraphNum !== state.currentParagraphNum

  if (!canUndo || !changedDoc) {
    return next
  }

  return {
    ...next,
    past: pushPast(state),
    future: [],
    selection: null,
  }
}
