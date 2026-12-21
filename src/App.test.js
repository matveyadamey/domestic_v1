import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'

it('opens an editable sheet and the PDF menu', async () => {
  const div = document.createElement('div')
  document.body.appendChild(div)
  localStorage.setItem('visited', 'true')
  const root = createRoot(div)
  try {
    await act(async () => root.render(<App />))
    expect(div.querySelector('.a4.activePage .paragraph')).not.toBeNull()
    await act(async () => div.querySelector('.app-menu-toggle').click())
    expect(div.querySelector('.app-menu-panel:not(.is-hidden) .button-pdf')).not.toBeNull()
  } finally {
    await act(async () => root.unmount())
    div.remove()
    localStorage.clear()
  }
})
