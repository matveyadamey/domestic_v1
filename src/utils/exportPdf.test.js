jest.mock('file-saver', () => ({ saveAs: jest.fn() }), { virtual: true })
jest.mock('html-to-image/lib', () => ({
  toCanvas: jest.fn(),
}), { virtual: true })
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
  return JsPDF
}, { virtual: true })

import { saveAs } from 'file-saver'
import { toCanvas } from 'html-to-image/lib'
import { exportPagesToPdf } from './exportPdf'

if (!Element.prototype.closest) {
  Element.prototype.closest = function closest(selector) {
    let el = this
    while (el && el.nodeType === 1) {
      if (el.matches && el.matches(selector)) return el
      el = el.parentElement || el.parentNode
    }
    return null
  }
}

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
    return exportPagesToPdf().then(
      () => {
        throw new Error('expected reject')
      },
      (err) => {
        expect(err.message).toMatch(/Нет страниц/)
      },
    )
  })

  it('falls back to saveAs when File System Access API is unavailable', () => {
    return exportPagesToPdf('test.pdf').then((result) => {
      expect(result).toBe(true)
      expect(saveAs).toHaveBeenCalled()
      expect(saveAs.mock.calls[0][1]).toBe('test.pdf')
    })
  })

  it('returns null when user cancels native save picker', () => {
    window.showSaveFilePicker = jest.fn(() => Promise.resolve(null))
    return exportPagesToPdf('test.pdf').then((result) => {
      expect(result).toBeNull()
      expect(saveAs).not.toHaveBeenCalled()
    })
  })

  it('keeps original page UI after export', () => {
    return exportPagesToPdf('test.pdf').then(() => {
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

    return exportPagesToPdf().then(() => {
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

    return exportPagesToPdf().then(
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

    return exportPagesToPdf('test.pdf').then(() => {
      expect(page.classList.contains('activePage')).toBe(true)
      expect(paragraph.classList.contains('activeParagraph')).toBe(true)
    })
  })
})
