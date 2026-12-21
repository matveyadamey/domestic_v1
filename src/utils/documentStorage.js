const STORE = 'documents'
const STATE_KEY = 'state'
const BACKUP_INTERVAL = 5 * 60 * 1000
const BACKUP_LIMIT = 5
const RECENT_LIMIT = 10

let connection

function openDatabase() {
  if (!connection) {
    connection = new Promise((resolve, reject) => {
      const request = window.indexedDB.open('domestic-documents', 1)
      request.onupgradeneeded = () => request.result.createObjectStore(STORE)
      request.onerror = () => reject(request.error)
      request.onsuccess = () => {
        const db = request.result
        db.onversionchange = () => {
          db.close()
          connection = null
        }
        db.onclose = () => { connection = null }
        resolve(db)
      }
    }).catch(error => {
      connection = null
      throw error
    })
  }
  return connection
}

// Read the index and access its documents in the same transaction, even across tabs.
function withState(mode, action) {
  return openDatabase().then(db => new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, mode)
    const store = transaction.objectStore(STORE)
    const request = store.get(STATE_KEY)
    let result
    let failure

    transaction.oncomplete = () => resolve(result)
    transaction.onabort = () => reject(failure || transaction.error || new Error('Транзакция хранилища прервана'))
    request.onsuccess = () => {
      try {
        result = action(store, request.result)
      } catch (error) {
        // A synchronous put failure (e.g. DataCloneError) must also roll back pruning.
        failure = error
        transaction.abort()
      }
    }
  }))
}

// Before document identities were introduced, only the version key was available.
function identity(version) {
  return version.documentId || `legacy:${version.id}`
}

function title(doc) {
  if (typeof doc?.name === 'string' && doc.name.trim()) return doc.name.trim()
  const pages = Array.isArray(doc) ? doc : doc?.syllables
  let firstSign
  if (Array.isArray(pages)) {
    for (const page of pages) {
      if (!Array.isArray(page)) continue
      for (const paragraph of page) {
        if (!Array.isArray(paragraph)) continue
        let line = ''
        for (const item of paragraph) {
          if (item?.type === 'BREAK' && line) break
          if (item?.type === 'KRUK') {
            if (!firstSign && item.name) firstSign = item.name
            if (item.text === '-') continue
          }
          if (typeof item?.text !== 'string') continue
          line += item.text.slice(0, 80 - line.length)
          if (line.length === 80 || (item.type === 'TEXT' && line.trim())) break
        }
        if (line.trim()) return line.trim().split(/\r?\n/, 1)[0]
      }
    }
  }
  return firstSign || 'Без названия'
}

// The same stored score may be referenced by both indexes. Pruning one must
// never invalidate a link in the other, or require copying a whole document.
function release(store, state, version) {
  if (!state.backups.some(entry => entry.id === version.id)
    && !state.recent.some(entry => entry.id === version.id)) store.delete(version.id)
}

export function saveDocument(doc, checkpoint = false) {
  return withState('readwrite', (store, state) => {
    const now = Date.now()
    if (!state) {
      state = { current: { id: 1 }, backups: [], recent: [], intervalStart: now }
    } else {
      const previous = state.current
      const switching = doc.documentId ? doc.documentId !== identity(previous) : checkpoint
      if (doc.revision && doc.revision === previous.revision) return
      if (!state.recent) state.recent = []
      if (switching || checkpoint || now - state.intervalStart >= BACKUP_INTERVAL) {
        state.backups.unshift(previous)
        state.current = { id: previous.id + 1 }
        state.intervalStart = now
        if (switching) {
          const index = state.recent.findIndex(entry => identity(entry) === doc.documentId)
          if (index >= 0) release(store, state, state.recent.splice(index, 1)[0])
          state.recent.unshift(previous)
          if (state.recent.length > RECENT_LIMIT) release(store, state, state.recent.pop())
        }
        if (state.backups.length > BACKUP_LIMIT) release(store, state, state.backups.pop())
      }
    }
    state.current.savedAt = now
    state.current.documentId = doc.documentId || identity(state.current)
    state.current.revision = doc.revision
    state.current.name = title(doc)
    store.put(doc, state.current.id)
    store.put(state, STATE_KEY)
  })
}

function readVersion(selectVersion) {
  return withState('readonly', (store, state) => {
    const version = state && selectVersion(state)
    if (!version) return null
    return { version, request: store.get(version.id) }
  }).then((result) => {
    const doc = result?.request.result
    if (doc && typeof doc === 'object') doc.documentId = identity(result.version)
    return doc || null
  })
}

export function readDocument() {
  return readVersion(state => state.current)
}

export function listBackups() {
  return withState('readonly', (store, state) => state ? state.backups : [])
}

export function readBackup(id) {
  return readVersion(state => state.backups.find(backup => backup.id === id))
}

export function listRecentDocuments() {
  return withState('readonly', (store, state) => {
    const recent = state?.recent || []
    // A v1 document replaced immediately after startup has no title in its index.
    for (const version of recent) {
      if (!version.name) {
        const request = store.get(version.id)
        request.onsuccess = () => { version.name = title(request.result) }
      }
    }
    return recent
  })
}

export function readRecentDocument(id) {
  return readVersion(state => state.recent?.find(entry => entry.id === id))
}
