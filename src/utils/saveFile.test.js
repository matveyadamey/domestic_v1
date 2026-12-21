import { saveWithDialog } from './saveFile'

afterEach(() => {
  delete window.__TAURI__
  delete window.showSaveFilePicker
})

it('passes PDF bytes unchanged and encodes a non-ASCII path in the Tauri file header', () => {
  const data = new Uint8Array([37, 80, 68, 70, 0, 255])
  const path = 'C:/Пение/Глас 1.pdf'
  const invoke = jest.fn(() => Promise.resolve(path))
  window.__TAURI__ = { core: { invoke } }
  return saveWithDialog({ defaultName: 'Глас 1.pdf', data }).then((saved) => {
    expect(saved).toBe(true)
    const [command, body, options] = invoke.mock.calls[1]
    expect(command).toBe('plugin:fs|write_file')
    expect(body).toBe(data)
    expect(decodeURIComponent(options.headers.path)).toBe(path)
  })
})

it('does not write a file after cancellation in Tauri', () => {
  const invoke = jest.fn(() => Promise.resolve(null))
  window.__TAURI__ = { core: { invoke } }
  return saveWithDialog({ defaultName: 'test.json', data: '{}' }).then((saved) => {
    expect(saved).toBe(false)
    expect(invoke).toHaveBeenCalledTimes(1)
  })
})

it('does not report success when the browser cannot finish writing the document', () => {
  const error = new Error('disk full')
  const writable = { write: () => Promise.resolve(), close: () => Promise.reject(error) }
  window.showSaveFilePicker = () => Promise.resolve({ createWritable: () => Promise.resolve(writable) })
  return saveWithDialog({ defaultName: 'test.json', data: '{}' }).then(
    () => { throw new Error('expected save to fail') },
    err => expect(err).toBe(error),
  )
})
