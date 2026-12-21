import {
  SET_SYLLABLES,
  ADD_SYLLABLE,
  REMOVE_LAST_SYLLABLE,
  REMOVE_SYLLABLE_BY_INDEX,
  REPEAT_SYLLABLE_BY_INDEX,
  FILTER_SYMBOLS_BY_NAME,
  FILTER_SYMBOLS_BY_OPTIONS,
  FILTER_SYMBOLS_BY_PITCH,
  ADD_TEXT_TO_SYLLABLE,
  GET_SYMBOLS,
  CHECK_ERROR,
  ERROR_NO_DEFINE_SYMBOL,
  MOVE_SYLLABLE,
  SHOW_MODAL_INSERT,
  SHOW_MODAL_EDIT,
  HIDE_MODAL,
  CHANGE_SYLLABLE,
  INSERT_SYLLABLE,
  CREATE_OPTIONS_LIST,
  SHOW_MODAL_EDIT_TEXT,
  HIDE_MODAL_EDIT_TEXT,
  EDIT_TEXT,
  CREATE_PITCH_LIST,
  ADD_PAGE,
  CHANGE_PAGE,
  REMOVE_PAGE,
  CREATE_TONE_LIST,
  GET_COMPOSITIONS,
  CHANGE_PARAGRAPH,
  DELETE_PARAGRAPH,
  SHOW_MODAL_DELETE_PARAGRAPH,
  HIDE_MODAL_DELETE_PARAGRAPH,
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

export const addSyllable = (syllable, position) => ({
  type: ADD_SYLLABLE,
  payload: position
    ? { syllable, ...position }
    : syllable,
})

export const removeLastSyllable = syllable => ({ type: REMOVE_LAST_SYLLABLE, payload: syllable })

export const removeSyllablebyIndex = payload => ({
  type: REMOVE_SYLLABLE_BY_INDEX,
  payload: typeof payload === 'number' ? { index: payload } : payload,
})

export const repeatSyllableByIndex = index => ({ type: REPEAT_SYLLABLE_BY_INDEX, payload: index })

export const moveSyllable = state => ({ type: MOVE_SYLLABLE, payload: state })

export const showModalInsert = index => ({ type: SHOW_MODAL_INSERT, payload: index })

export const setSyllables = (syllables, meta = {}) => ({
  type: SET_SYLLABLES,
  payload: syllables,
  meta,
})

export const filterSymbolsByName = state => ({ type: FILTER_SYMBOLS_BY_NAME, payload: state })

export const filterSymbolsByOptions = state => ({ type: FILTER_SYMBOLS_BY_OPTIONS, payload: state })

export const filterSymbolsByPitch = state => ({ type: FILTER_SYMBOLS_BY_PITCH, payload: state })

export const addTextToSyllable = state => ({ type: ADD_TEXT_TO_SYLLABLE, payload: state })

export const getSymbols = state => ({ type: GET_SYMBOLS, payload: state })

export const checkError = symbolsForCheck => ({ type: CHECK_ERROR, payload: symbolsForCheck })

export const ErrorNoDefineSymbol = state => ({ type: ERROR_NO_DEFINE_SYMBOL, payload: state })

export const showModalEdit = editableSyllable => ({ type: SHOW_MODAL_EDIT, payload: editableSyllable })  

export const hideModal = state => ({ type: HIDE_MODAL, payload: state })

export const changeSyllable = (indexOfChangingSyllable, syllable) => ({ type: CHANGE_SYLLABLE, payload: {indexOfChangingSyllable, syllable } })  

export const insertSyllable = (index, syllable) => ({ type: INSERT_SYLLABLE, payload: { index, syllable } })  

export const createOptionsList = nameOfSymbol => ({ type: CREATE_OPTIONS_LIST, payload: nameOfSymbol })  

export const showModalEditText = indexOfEditableText => ({ type: SHOW_MODAL_EDIT_TEXT, payload: indexOfEditableText })  

export const hideModalEditText = state => ({ type: HIDE_MODAL_EDIT_TEXT, payload: state })

export const editText = payload => ({
  type: EDIT_TEXT,
  payload: typeof payload === 'string' ? { text: payload } : payload,
})

export const createPitchList = state => ({ type: CREATE_PITCH_LIST, payload: state })

export const addPage = prevPageNum => ({ type: ADD_PAGE, payload: prevPageNum })

export const changePage = pageIndex => ({ type: CHANGE_PAGE, payload: pageIndex })

export const removePage = pageIndex => ({ type: REMOVE_PAGE, payload: pageIndex })

export const createToneList = state => ({ type: CREATE_TONE_LIST, payload: state })

export const getCompositions = state => ({ type: GET_COMPOSITIONS, payload: state })

export const changeParagraph = paragraphIndex => ({ type: CHANGE_PARAGRAPH, payload: paragraphIndex })  

export const showModalDeleteParagraph = paragraphIndex => ({ type: SHOW_MODAL_DELETE_PARAGRAPH, payload: paragraphIndex })  

export const hideModalDeleteParagraph = state => ({ type: HIDE_MODAL_DELETE_PARAGRAPH, payload: state })  

export const deleteParagraph = paragraphIndex => ({ type: DELETE_PARAGRAPH, payload: paragraphIndex })  

export const setPaperStyle = (name, value) => ({ type: SET_PAPER_STYLE, payload: { name, value } })

export const setStorageError = message => ({ type: SET_STORAGE_ERROR, payload: message })

export const toggleShowPagination = state => ({ type: TOGGLE_SHOW_PAGINATION, payload: state })  

export const toggleShowDvoeznamennik = () => ({ type: TOGGLE_SHOW_DVOEZNAMENNIK })

export const setInsertCaret = (pageIndex, paragraphIndex, caretIndex) => ({
  type: SET_INSERT_CARET,
  payload: { pageIndex, paragraphIndex, caretIndex },
})

export const toggleModalDeletePage = pageIndex => ({ type: TOGGLE_MODAL_DELETE_PAGE, payload: pageIndex })  

export const undo = () => ({ type: UNDO })

export const redo = () => ({ type: REDO })

export const addComposition = composition => ({
  type: ADD_COMPOSITION,
  payload: composition.value.map((value, index) => {
    const notes = composition.valueNotes?.[index]
    return {
      type: 'KRUK', value, text: '-', name: composition.name,
      notes: notes && notes !== '###' ? String(notes) : '', notesFixed: true,
    }
  }),
})

export const setSelection = selection => ({ type: SET_SELECTION, payload: selection })

export const clearSelection = () => ({ type: CLEAR_SELECTION })

/** Move caret and set/extend selection in one reducer step (avoids caret clearing selection). */
export const extendSelection = payload => ({ type: EXTEND_SELECTION, payload })

export const copySelection = () => ({ type: COPY_SELECTION })

export const cutSelection = () => ({ type: CUT_SELECTION })

export const pasteClipboard = () => ({ type: PASTE_CLIPBOARD })

export const deleteSelection = () => ({ type: DELETE_SELECTION })

