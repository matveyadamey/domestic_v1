jest.mock('file-saver', () => ({ saveAs: jest.fn() }))
jest.mock('html-to-image', () => ({ toCanvas: jest.fn() }))
jest.mock('jspdf', () => {
  function JsPDF() {
    this.internal = {
      pageSize: {
        getWidth: () => 210,
        getHeight: () => 297,
        width: 210,
        height: 297,
      },
    }
    this.addPage = jest.fn()
    this.addImage = jest.fn()
    this.output = jest.fn(() => new ArrayBuffer(8))
  }
  return { jsPDF: JsPDF }
})

import { saveAs } from 'file-saver'
import { toCanvas } from 'html-to-image'
import { exportPagesToPdf as exportPdf } from './exportPdf'

const exportRaster = (name, wait) => exportPdf(name, wait, 'raster')

function makePage() {
  const page = document.createElement('div')
  page.className = 'a4'
  const btn = document.createElement('button')
  btn.className = 'bucvica-button'
  btn.textContent = 'x'
  page.appendChild(btn)
  return page
}

function makeCanvas(pixel) {
  return {
    width: 400,
    height: 600,
    getContext: () => ({ getImageData: () => ({ data: pixel }) }),
    toDataURL: jest.fn(() => 'data:image/png;base64,xx'),
  }
}

function addContent(page) {
  const item = document.createElement('div')
  item.setAttribute('data-paginate-item', '1')
  item.textContent = 'Глас'
  page.appendChild(item)
  page.getBoundingClientRect = () => ({ left: 0, top: 0, width: 100, height: 150 })
  item.getBoundingClientRect = () => ({ left: 10, top: 20, width: 60, height: 10 })
}

describe('exportPagesToPdf', () => {
  let area
  const originalFrame = window.requestAnimationFrame

  beforeEach(() => {
    saveAs.mockClear()
    window.requestAnimationFrame = callback => callback()
    toCanvas.mockReset()
    toCanvas.mockImplementation(() => Promise.resolve(makeCanvas([255, 255, 255, 255])))
    area = document.createElement('div')
    area.className = 'paperArea'
    area.appendChild(makePage())
    document.body.appendChild(area)
    delete window.showSaveFilePicker
  })

  afterEach(() => {
    window.requestAnimationFrame = originalFrame
    if (area && area.parentNode) {
      area.parentNode.removeChild(area)
    }
  })

  it('rejects when there are no pages', () => {
    area.parentNode.removeChild(area)
    area = null
    return exportPdf().then(
      () => {
        throw new Error('expected reject')
      },
      (err) => {
        expect(err.message).toMatch(/Нет страниц/)
      },
    )
  })

  it('falls back to saveAs when File System Access API is unavailable', () => {
    return exportRaster('test.pdf').then((result) => {
      expect(result).toBe(true)
      expect(saveAs).toHaveBeenCalled()
      expect(saveAs.mock.calls[0][1]).toBe('test.pdf')
    })
  })

  it('returns null when user cancels native save picker', () => {
    window.showSaveFilePicker = jest.fn(() => Promise.resolve(null))
    return exportPdf('test.pdf').then((result) => {
      expect(result).toBeNull()
      expect(saveAs).not.toHaveBeenCalled()
    })
  })

  it('opens the picker within the click but includes sheets created during layout', () => {
    const write = jest.fn()
    const close = jest.fn()
    const createWritable = () => Promise.resolve({ write, close })
    window.showSaveFilePicker = jest.fn(() => Promise.resolve({ createWritable }))
    const waitForLayout = () => Promise.resolve().then(() => area.appendChild(makePage()))
    const saving = exportRaster('score.pdf', waitForLayout)
    expect(window.showSaveFilePicker).toHaveBeenCalledTimes(1)
    return saving.then(() => {
      expect(toCanvas).toHaveBeenCalledTimes(2)
      expect(toCanvas.mock.calls[1][0]).toBe(area.lastChild)
      expect(write).toHaveBeenCalledTimes(1)
      expect(close).toHaveBeenCalledTimes(1)
    })
  })

  it('keeps original page UI after export', () => {
    return exportRaster('test.pdf').then(() => {
      expect(area.querySelector('.bucvica-button')).toBeTruthy()
      expect(saveAs).toHaveBeenCalled()
    })
  })

  it('recaptures a blank score before saving, without duplicating intentionally empty pages', () => {
    const page = area.querySelector('.a4')
    addContent(page)
    area.appendChild(makePage())
    const blank = makeCanvas([255, 255, 255, 255])
    const score = makeCanvas([255, 0, 0, 255])
    toCanvas.mockImplementationOnce(() => Promise.resolve(blank))
    toCanvas.mockImplementationOnce(() => Promise.resolve(score))

    return exportRaster().then(() => {
      expect(toCanvas.mock.calls.map(call => call[0])).toEqual([page, page, area.lastChild])
      expect(blank.toDataURL).not.toHaveBeenCalled()
      expect(score.toDataURL).toHaveBeenCalledTimes(1)
      expect(saveAs).toHaveBeenCalledTimes(1)
    })
  })

  it('does not save a persistently blank score and restores the editor', () => {
    const page = area.querySelector('.a4')
    page.classList.add('activePage')
    addContent(page)

    return exportRaster().then(
      () => { throw new Error('expected blank capture to fail') },
      (err) => {
        expect(err.message).toMatch(/отрисовать/)
        expect(toCanvas).toHaveBeenCalledTimes(2)
        expect(saveAs).not.toHaveBeenCalled()
        expect(page.classList.contains('activePage')).toBe(true)
      },
    )
  })

  it('strips paragraph selection for capture then restores it', () => {
    const page = area.querySelector('.a4')
    page.classList.add('activePage')
    const paragraph = document.createElement('div')
    paragraph.className = 'paragraph activeParagraph'
    page.appendChild(paragraph)

    toCanvas.mockImplementation((node) => {
      expect(node.classList.contains('activePage')).toBe(false)
      expect(node.querySelector('.activeParagraph')).toBeNull()
      expect(paragraph.classList.contains('activeParagraph')).toBe(false)
      return Promise.resolve(makeCanvas([255, 255, 255, 255]))
    })

    return exportRaster('test.pdf').then(() => {
      expect(page.classList.contains('activePage')).toBe(true)
      expect(paragraph.classList.contains('activeParagraph')).toBe(true)
    })
  })
})
