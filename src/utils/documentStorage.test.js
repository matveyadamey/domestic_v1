/** @jest-environment node */
import { IDBFactory } from 'fake-indexeddb'

let storage

beforeEach(() => {
  global.window = { indexedDB: new IDBFactory() }
  jest.isolateModules(() => { storage = require('./documentStorage') })
})

afterEach(() => {
  delete global.window
  jest.restoreAllMocks()
})

function score(documentId, text) {
  return { documentId, syllables: [[[{ type: 'TEXT', text }]]] }
}

it('keeps the most recent edit of an older document when all its backups expire', async () => {
  const clock = jest.spyOn(Date, 'now').mockReturnValue(1000)
  await storage.saveDocument(score('a', 'Черновик'))
  const last = score('a', 'Первая строка')
  await storage.saveDocument(last)
  await storage.saveDocument({ ...score('b', 'Второй'), name: 'Пение.json' }, true)
  for (let i = 1; i <= 6; i += 1) {
    clock.mockReturnValue(1000 + i * 300000)
    await storage.saveDocument({ ...score('b', `Вариант ${i}`), name: 'Пение.json' })
  }
  const recent = await storage.listRecentDocuments()
  expect(recent.map(item => item.name)).toEqual(['Первая строка'])
  const backups = await storage.listBackups()
  expect(backups).toHaveLength(5)
  expect(await storage.readBackup(recent[0].id)).toBeNull()
  const reopened = await storage.readRecentDocument(recent[0].id)
  expect(reopened).toEqual(last)
  await storage.saveDocument(reopened, true)
  expect((await storage.listRecentDocuments()).map(item => item.name)).toEqual(['Пение.json'])
  expect(await storage.readDocument()).toEqual(last)
})

it('identifies an unlabelled composition by its name rather than placeholder dashes', async () => {
  const sign = { type: 'KRUK', text: '-', name: 'Кичиги' }
  await storage.saveDocument({ documentId: 'chant', syllables: [[[sign, sign]]] })
  await storage.saveDocument(score('new', 'Другой'), true)
  expect((await storage.listRecentDocuments())[0].name).toBe('Кичиги')
})

it('keeps an independent backup after a document is reopened and edited', async () => {
  const first = score('a', 'Старая версия')
  await storage.saveDocument(first)
  await storage.saveDocument(score('b', 'Другой'), true)
  const [entry] = await storage.listRecentDocuments()
  await storage.saveDocument(await storage.readRecentDocument(entry.id), true)
  await storage.saveDocument(score('a', 'Новая версия'))
  expect(await storage.readBackup(entry.id)).toEqual(first)
  expect(await storage.readRecentDocument(entry.id)).toBeNull()
})

it('preserves documents and backups from the original IndexedDB index', async () => {
  const original = { syllables: [[[{ type: 'TEXT', text: 'Из старой версии' }]]] }
  await new Promise((resolve, reject) => {
    const request = window.indexedDB.open('domestic-documents', 1)
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore('documents')
      store.put({ current: { id: 2, savedAt: 200 }, backups: [{ id: 1, savedAt: 100 }], intervalStart: 200 }, 'state')
      store.put({ syllables: [[[]]] }, 1)
      store.put(original, 2)
    }
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      request.result.close()
      resolve()
    }
  })
  const saved = await storage.readDocument()
  await storage.saveDocument(score('new', 'Новый лист'), true)
  const [entry] = await storage.listRecentDocuments()
  expect(entry.name).toBe('Из старой версии')
  expect(entry.savedAt).toBe(200)
  expect(await storage.readRecentDocument(entry.id)).toEqual(saved)
  expect((await storage.readBackup(1)).syllables).toEqual([[[]]])
})
