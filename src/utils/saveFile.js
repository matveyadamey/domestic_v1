import { saveAs } from 'file-saver'

export function isTauriRuntime() {
  return typeof window !== 'undefined' && !!(
    window.__TAURI_INTERNALS__ ||
    window.__TAURI__ ||
    window.__TAURI_METADATA__
  )
}

/** Use the desktop shell's global API; browser builds don't need Tauri packages. */
function tauriInvoke(cmd, args, options) {
  const core = window.__TAURI__ && window.__TAURI__.core
  if (!core || typeof core.invoke !== 'function') {
    return Promise.reject(new Error('Tauri core.invoke is not available'))
  }
  return core.invoke(cmd, args, options)
}

function toBytes(data) {
  if (typeof data !== 'string') {
    return data instanceof Uint8Array ? data : new Uint8Array(data)
  }
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(data)
  }
  const utf8 = unescape(encodeURIComponent(data))
  const arr = new Uint8Array(utf8.length)
  for (let i = 0; i < utf8.length; i += 1) {
    arr[i] = utf8.charCodeAt(i)
  }
  return arr
}

/**
 * Native Save As dialog + write bytes/text.
 * Tauri: dialog + fs via global invoke. Browser: showSaveFilePicker, else file-saver.
 * @returns {Promise<boolean>} true if saved, false if cancelled
 */
export function saveWithDialog({
  defaultName,
  data,
  mimeType = 'application/octet-stream',
  filters,
}) {
  if (isTauriRuntime()) {
    return saveWithTauri({ defaultName, data, filters })
  }

  return saveWithBrowser({ defaultName, data, mimeType, filters })
}

function saveWithTauri({ defaultName, data, filters }) {
  return tauriInvoke('plugin:dialog|save', {
    options: {
      defaultPath: defaultName,
      filters: filters || [{ name: 'All files', extensions: ['*'] }],
    },
  }).then((path) => {
    if (!path) return false
    // plugin-fs v2 expects a raw IPC body and a URL-encoded path header.
    return tauriInvoke('plugin:fs|write_file', toBytes(data), {
      headers: { path: encodeURIComponent(path), options: '{}' },
    }).then(() => true)
  })
}

function saveWithBrowser({ defaultName, data, mimeType, filters }) {
  if (typeof window.showSaveFilePicker === 'function') {
    const types = (filters || []).map((f) => {
      const exts = (f.extensions || []).map((e) => (e.startsWith('.') ? e : `.${e}`))
      const accept = {}
      if (exts.indexOf('.json') !== -1) accept['application/json'] = exts
      else if (exts.indexOf('.pdf') !== -1) accept['application/pdf'] = exts
      else accept[mimeType] = exts.length ? exts : ['.*']
      return { description: f.name || 'File', accept }
    })

    return window.showSaveFilePicker({
      suggestedName: defaultName,
      types: types.length ? types : undefined,
    }).then((handle) => {
      if (!handle) return false
      return handle.createWritable().then((writable) => (
        Promise.resolve(writable.write(data))
          .then(() => writable.close())
          .then(() => true)
      ))
    }).catch((err) => {
      if (err && err.name === 'AbortError') return false
      throw err
    })
  }

  const blob = new Blob([data], { type: mimeType })
  saveAs(blob, defaultName)
  return Promise.resolve(true)
}
