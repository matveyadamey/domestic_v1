import { filter, find, difference, uniq } from 'lodash'
import { KRUKI, COMPOSITIONS } from '../res/index'

import {
  FILTER_SYMBOLS_BY_NAME,
  CREATE_OPTIONS_LIST,
  FILTER_SYMBOLS_BY_OPTIONS,
  FILTER_SYMBOLS_BY_PITCH,
  ADD_TEXT_TO_SYLLABLE,
  GET_SYMBOLS,
  CHECK_ERROR,
  ERROR_NO_DEFINE_SYMBOL,
  CREATE_PITCH_LIST,
  CREATE_TONE_LIST,
  GET_COMPOSITIONS,
} from '../constants/'

const initialState = {
  symbols: KRUKI,
  compositions: COMPOSITIONS,
  error: '',
  currentSymbols: [],
  options: [],
  tones:[],
}

const checkError = (symbols) => {
  if (symbols.length === 0) {
    return 'Ошибка. Такого крюка в базе нет.'
  }
  return ''
}

export default (state = initialState, action) => {
  switch (action.type) {
    case FILTER_SYMBOLS_BY_NAME: {
      const { symbols } = state
      const currentNameOfSymbol = action.payload
      const symbolsFilteredByName = find(symbols, symbol => symbol.label === currentNameOfSymbol)

      return {
        ...state,
        currentSymbols: symbolsFilteredByName,
        symbols: symbolsFilteredByName,
      }
    }

    case FILTER_SYMBOLS_BY_OPTIONS: {
      const { symbols } = state
      const currentOptionsOfSymbol = action.payload
      const symbolsFilteredByOptions = filter(symbols.value, symbol =>
        difference(currentOptionsOfSymbol, symbol.opts).length === 0
        && difference(symbol.opts, currentOptionsOfSymbol).length === 0)
      return {
        ...state,
        symbolsFilteredByOptions,
        currentSymbols: symbolsFilteredByOptions,
        error: checkError(symbolsFilteredByOptions),
      }
    }

    case FILTER_SYMBOLS_BY_PITCH: {
      const { symbolsFilteredByOptions } = state
      const currentPitchOfSymbol = action.payload
      const symbolsFilteredByPitch = filter(symbolsFilteredByOptions, ({ pitch }) => pitch === currentPitchOfSymbol)  

      return {
        ...state,
        symbolsFilteredByPitch,
        currentSymbols: symbolsFilteredByPitch,
        error: checkError(symbolsFilteredByPitch),
      }
    }

    case ADD_TEXT_TO_SYLLABLE: {
      const symbolWithText = { ...state.symbolsFilteredByPitch[0], text: action.payload, type: 'KRUK' }
      return {
        ...state,
        symbolWithText,
      }
    }

    case CREATE_OPTIONS_LIST: {
      const { symbols } = state
      const labels = uniq(symbols.value.flatMap(symbol => symbol.opts)).map((label, value) => ({ value, label }))

      return {
        ...state,
        options: labels,
      }
    }

    case CREATE_PITCH_LIST: {
      const { currentSymbols } = state
      const labels = uniq(currentSymbols.map(symbol => symbol.pitch)).map((label, value) => ({ value, label }))

      return {
        ...state,
        pitchs: labels,
      }
    }

    case CREATE_TONE_LIST: {
      const labels = uniq(action.payload.map(item => item.tone)).map((label, value) => ({ value, label }))

      return {
        ...state,
        compositions: action.payload,
        tones: labels,
      }
    }

    case GET_SYMBOLS:
      return {
        ...state,
        symbols: KRUKI,
      }

    case GET_COMPOSITIONS:
      return {
        ...state,
        compositions: COMPOSITIONS,
      }

    case CHECK_ERROR: {
      const symbolsForCheck = action.payload
      if (symbolsForCheck.length === 0) {
        return {
          ...state,
          error: 'Ошибка. Такого крюка нет в базе',
        }
      }
      return {
        ...state,
        error: '',
      }
    }

    case ERROR_NO_DEFINE_SYMBOL: {
      return {
        ...state,
        error: 'Ошибка. Не выбран крюк или его помета',
      }
    }

    default: {
      return state
    }
  }
}
