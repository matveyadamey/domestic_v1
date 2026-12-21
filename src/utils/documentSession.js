import { setStorageError, setSyllables } from '../actions'
import { readScore } from './documentFormat'
import { readDocument, saveDocument } from './documentStorage'

export function scoreFromPaper({ syllables, paperStyle, showPagination, showDvoeznamennik }) {
  return { syllables, paperStyle, showPagination, showDvoeznamennik }
}

const SAVE_ERROR = 'Автосохранение не удалось. Сохраните документ через «Экспорт в файл».'
const LOAD_ERROR = 'Не удалось прочитать хранилище. Автосохранение отключено до перезапуска. Сохраните работу в файл.'

const CORRUPT_ERROR = 'Повреждён документ автосохранения. Откройте резервную копию в меню или загрузите файл.'
const RECOVERY_PREFIX = 'domestic:unsaved:'
const SAVE_DELAY = 400
const MAX_DELAY = 2000

// File imports and exports remain independent of local document identities.
export function readStoredScore(value) {
  const doc = readScore(value)
  if (typeof value.name === 'string') doc.name = value.name
  if (typeof value.documentId === 'string') doc.documentId = value.documentId
  return doc
}

let activeSession

function createSession(store) {
  const tab = crypto.getRandomValues(new Uint32Array(4)).join('-')
  const recoveryKey = RECOVERY_PREFIX + tab
  const journals = new Map()
  const queue = []
  let serial = 0
  let timer
  let deadline
  let writer
  let disabled = false
  let lastEdit = 0
  let protectedRevision

  function nextId() {
    serial += 1
    return `${tab}:${serial}`
  }

  // IndexedDB cannot be awaited on pagehide. Serialize only outstanding writes
  // on suspension or failure, including a write already handed to IndexedDB.
  function protect() {
    const revision = queue.at(-1)?.doc.revision
    if (!revision || revision === protectedRevision) return true
    try {
      const data = JSON.stringify(queue)
      localStorage.setItem(recoveryKey, data)
      journals.set(recoveryKey, data)
      protectedRevision = revision
      return true
    } catch {
      return false
    }
  }

  function clearRecovery() {
    for (const [key, data] of journals) {
      // Another tab may have continued editing after we read its journal.
      if (localStorage.getItem(key) === data) localStorage.removeItem(key)
    }
    journals.clear()
    protectedRevision = undefined
  }

  function recover(saved) {
    const entries = new Map()
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i)
      if (!key?.startsWith(RECOVERY_PREFIX)) continue
      const data = localStorage.getItem(key)
      try {
        const pending = JSON.parse(data).map(({ doc, checkpoint }) => {
          const { revision, editedAt } = doc
          if (typeof revision !== 'string' || !Number.isFinite(editedAt)) throw new Error(CORRUPT_ERROR)
          return { doc: { ...readStoredScore(doc), revision, editedAt }, checkpoint: !!checkpoint }
        })
        // A crash may have happened between commit and journal cleanup. Earlier
        // writes in this queue have also committed, in dispatch order.
        const committed = pending.findIndex(entry => entry.doc.revision === saved?.revision)
        for (let j = committed + 1; j < pending.length; j += 1) {
          const entry = pending[j]
          if (entry.doc.documentId === saved?.documentId && entry.doc.editedAt < saved.editedAt) continue
          entries.set(entry.doc.revision, entry)
        }
        journals.set(key, data)
      } catch {
        // Leave the bad journal intact without hiding recoverable work in other tabs.
        if (!disabled) store.dispatch(setStorageError(CORRUPT_ERROR))
      }
    }
    queue.push(...entries.values())
    queue.sort((a, b) => a.doc.editedAt - b.doc.editedAt)
    // Keep an already newer document active after rescuing another tab's work.
    if (queue.length && queue.at(-1).doc.editedAt < saved?.editedAt) {
      queue.push({ doc: { ...readStoredScore(saved), revision: saved.revision, editedAt: saved.editedAt }, checkpoint: true })
    }
    lastEdit = queue.at(-1)?.doc.editedAt || saved?.editedAt || 0
    if (!queue.length) clearRecovery()
    return queue.at(-1)?.doc
  }

  async function drain() {
    try {
      while (queue.length) {
        const { doc, checkpoint } = queue[0]
        await saveDocument(doc, checkpoint)
        // An edit can replace the queued snapshot during the transaction.
        if (queue[0].doc === doc) queue.shift()
        else queue[0].checkpoint = false
      }
      window.removeEventListener('beforeunload', suspend)
      clearRecovery()
      if (store.getState().paper.storageError === SAVE_ERROR) store.dispatch(setStorageError(null))
      return null
    } catch (error) {
      protect()
      store.dispatch(setStorageError(SAVE_ERROR))
      return error
    } finally {
      writer = null
    }
  }

  function flush() {
    clearTimeout(timer)
    clearTimeout(deadline)
    deadline = undefined
    if (disabled) {
      protect()
      return new Error(LOAD_ERROR)
    }
    if (!writer && queue.length) writer = drain()
    return writer
  }

  function enqueue(paper, checkpoint) {
    const tail = queue.at(-1)
    lastEdit = Math.max(Date.now(), lastEdit + 1)
    const doc = {
      ...scoreFromPaper(paper),
      name: paper.name,
      documentId: paper.documentId || tab,
      revision: nextId(),
      editedAt: lastEdit,
    }
    if (!tail) window.addEventListener('beforeunload', suspend)
    if (tail && !checkpoint) {
      tail.doc = doc
    } else {
      queue.push({ doc, checkpoint })
    }
    if (writer) return
    if (checkpoint) {
      flush()
    } else {
      clearTimeout(timer)
      timer = setTimeout(flush, SAVE_DELAY)
      if (!deadline) deadline = setTimeout(flush, MAX_DELAY)
    }
  }

  return {
    nextId, enqueue, flush, protect, recover,
    disable() { disabled = true },
  }
}

function suspend(event) {
  if (!activeSession.protect() && event.type === 'beforeunload') {
    event.preventDefault()
    event.returnValue = true
  }
  activeSession.flush()
}

function onVisibilityChange(event) {
  if (document.visibilityState === 'hidden') suspend(event)
}

export async function flushAutosave() {
  const error = await activeSession?.flush()
  if (error) throw error
}

export const autosave = (store) => {
  const session = createSession(store)
  activeSession = session
  window.addEventListener('pagehide', suspend)
  document.addEventListener('visibilitychange', onVisibilityChange)

  return next => (action) => {
    const before = store.getState().paper
    const meta = action.meta || {}
    // Identity belongs to the undo snapshot. A freshly imported file gets a
    // new identity even when another document has the same filename.
    if (meta.document && !meta.document.documentId) {
      action = {
        ...action,
        meta: { ...meta, document: { ...meta.document, documentId: session.nextId() } },
      }
    }
    const result = next(action)
    const after = store.getState().paper
    if (meta.startup) return result
    const checkpoint = !!meta.document || before.documentId !== after.documentId
    if (checkpoint || before.syllables !== after.syllables || before.paperStyle !== after.paperStyle
      || before.showPagination !== after.showPagination
      || before.showDvoeznamennik !== after.showDvoeznamennik) {
      session.enqueue(after, checkpoint)
    }
    return result
  }
}

function legacyScore() {
  const pages = localStorage.getItem('pages')
  const staff = localStorage.getItem('showDvoeznamennik')
  if (!pages && staff === null) return null
  return readScore({
    syllables: pages ? JSON.parse(pages) : [[[]]],
    showDvoeznamennik: staff !== 'false',
  })
}

// Finish recovery before mounting the editor: a late read must never overwrite
// the first edit. Keep the old localStorage data untouched during migration.
export async function restoreDocument(store) {
  const session = activeSession
  let saved
  let unreadable = false
  try {
    saved = await readDocument()
  } catch {
    unreadable = true
    session.disable()
    store.dispatch(setStorageError(LOAD_ERROR))
  }

  let recovered
  try {
    recovered = session.recover(saved)
  } catch {
    if (!unreadable) store.dispatch(setStorageError(CORRUPT_ERROR))
  }

  try {
    const doc = recovered || (saved ? readStoredScore(saved) : legacyScore())
    if (!doc) return
    store.dispatch(setSyllables(doc.syllables, {
      document: doc, startup: true, skipHistory: true,
    }))
  } catch {
    if (!unreadable) store.dispatch(setStorageError(CORRUPT_ERROR))
    return
  }

  if (unreadable) return
  if (!saved && !recovered) session.enqueue(store.getState().paper, false)
  // Failure leaves the recovered edits in memory and their journal on disk.
  if (!saved || recovered) await session.flush()
}
