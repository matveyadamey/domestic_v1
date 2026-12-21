import { applyMiddleware, combineReducers, createStore } from 'redux'
import paper from '../reducers/paperReducer'
import { addSyllable, setSyllables, undo } from '../actions'
import { autosave, flushAutosave, restoreDocument } from './documentSession'
import { readDocument, saveDocument } from './documentStorage'

jest.mock('./documentStorage', () => ({ readDocument: jest.fn(), saveDocument: jest.fn() }))

const pages = [[[{ type: 'TEXT', text: 'Глас' }]]]
let store

function editor() {
  return createStore(combineReducers({ paper }), applyMiddleware(autosave))
}

beforeEach(() => {
  jest.useFakeTimers()
  localStorage.clear()
  readDocument.mockReset()
  saveDocument.mockReset()
  readDocument.mockImplementation(() => Promise.resolve(null))
  saveDocument.mockImplementation(() => Promise.resolve())
  store = editor()
})

afterEach(() => {
  jest.restoreAllMocks()
  jest.useRealTimers()
})

it('migrates the legacy document and staff setting without creating an empty undo entry', () => {
  localStorage.setItem('pages', JSON.stringify(pages))
  localStorage.setItem('showDvoeznamennik', 'false')
  return restoreDocument(store).then(() => {
    store.dispatch(undo())
    const saved = saveDocument.mock.calls[0][0]
    expect(saved.syllables).toEqual(pages)
    expect(saved.showDvoeznamennik).toBe(false)
    expect(store.getState().paper.syllables).toEqual(pages)
  })
})

it('does not replace corrupt saved data with an empty sheet at startup', () => {
  localStorage.setItem('pages', '{')
  return restoreDocument(store).then(() => {
    expect(store.getState().paper.storageError).toMatch(/Повреждён/)
    expect(saveDocument).not.toHaveBeenCalled()
    expect(localStorage.getItem('pages')).toBe('{')
  })
})

it('reports failed writes to both the editor and an explicit flush, and retries the latest edit', async () => {
  saveDocument.mockRejectedValueOnce(new Error('QuotaExceededError'))
  store.dispatch(addSyllable(pages[0][0][0]))
  await expect(flushAutosave()).rejects.toThrow('QuotaExceededError')
  expect(store.getState().paper.storageError).toMatch(/Экспорт в файл/)
  expect(store.getState().paper.syllables).toEqual(pages)
  store.dispatch(addSyllable({ type: 'BREAK' }))
  await flushAutosave()
  expect(saveDocument.mock.calls.at(-1)[0].syllables).toEqual([[[pages[0][0][0], { type: 'BREAK' }]]])
  expect(store.getState().paper.storageError).toBeNull()
})

it('coalesces typing but still commits edits during uninterrupted input', async () => {
  for (let i = 0; i < 10; i += 1) {
    store.dispatch(addSyllable({ type: 'TEXT', text: String(i) }))
    jest.advanceTimersByTime(200)
  }
  expect(saveDocument).toHaveBeenCalledTimes(1)
  await flushAutosave()
  expect(saveDocument.mock.calls[0][0].syllables[0][0].map(item => item.text).join('')).toBe('0123456789')
})

it('commits the previous document before a replacement and preserves its identity on undo', async () => {
  store.dispatch(addSyllable(pages[0][0][0]))
  store.dispatch(setSyllables([[[]]], { document: { name: 'Второй.json' } }))
  await flushAutosave()
  const [[first], [second, checkpoint]] = saveDocument.mock.calls
  expect(first.syllables).toEqual(pages)
  expect(checkpoint).toBe(true)
  expect(second.name).toBe('Второй.json')
  expect(second.documentId).not.toBe(first.documentId)
  store.dispatch(undo())
  await flushAutosave()
  const [restored, restoredCheckpoint] = saveDocument.mock.calls.at(-1)
  expect(restored.syllables).toEqual(pages)
  expect(restored.documentId).toBe(first.documentId)
  expect(restored.name).toBeFalsy()
  expect(restoredCheckpoint).toBe(true)
})

it('recovers the last edit on pagehide even while an earlier save has not completed', async () => {
  let finish
  saveDocument.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve }))
  store.dispatch(addSyllable(pages[0][0][0]))
  const writing = flushAutosave()
  store.dispatch(addSyllable({ type: 'BREAK' }))
  window.dispatchEvent(new Event('pagehide'))

  const restarted = editor()
  await restoreDocument(restarted)
  expect(restarted.getState().paper.syllables).toEqual([[[pages[0][0][0], { type: 'BREAK' }]]])
  expect(localStorage.length).toBe(0)
  finish()
  await writing
})

it('starts saving immediately when the page is hidden', async () => {
  jest.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
  store.dispatch(addSyllable(pages[0][0][0]))
  document.dispatchEvent(new Event('visibilitychange'))
  expect(saveDocument.mock.calls[0][0].syllables).toEqual(pages)
  await flushAutosave()
  expect(localStorage.length).toBe(0)
})

it('keeps an unreadable database untouched even after another edit', async () => {
  readDocument.mockRejectedValueOnce(new Error('unavailable'))
  await restoreDocument(store)
  store.dispatch(addSyllable(pages[0][0][0]))
  await expect(flushAutosave()).rejects.toThrow(/отключено/)
  expect(store.getState().paper.storageError).toMatch(/отключено/)
  expect(saveDocument).not.toHaveBeenCalled()
})

it('restores content and formatting together after replacing a saved document', () => {
  const doc = { syllables: pages, paperStyle: { fontSize: 61 }, showPagination: false }
  readDocument.mockImplementationOnce(() => Promise.resolve(doc))
  return restoreDocument(store).then(() => {
    store.dispatch(setSyllables([[[]]], { document: { showPagination: true } }))
    expect(saveDocument.mock.calls[0][1]).toBe(true)
    store.dispatch(undo())
    expect(store.getState().paper.syllables).toEqual(pages)
    expect(store.getState().paper.paperStyle.fontSize).toBe(61)
    expect(store.getState().paper.showPagination).toBe(false)
  })
})
