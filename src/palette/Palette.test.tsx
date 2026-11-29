import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ICON_DRAG_MIME, ICONS } from '../model/icons'
import { renderApp } from '../test/render'
import { Palette } from './Palette'

describe('Palette', () => {
  it('affiche toutes les icônes', () => {
    renderApp(<Palette />)
    for (const icon of Object.values(ICONS).filter((icon) => !icon.hidden)) {
      expect(screen.getByRole('button', { name: icon.label })).toBeInTheDocument()
    }
  })

  it('expose la clé d’icône dans le dataTransfer', () => {
    renderApp(<Palette />)
    const setData = vi.fn()
    fireEvent.dragStart(screen.getByRole('button', { name: 'Groupe' }), {
      dataTransfer: { setData, effectAllowed: 'none' },
    })
    expect(setData).toHaveBeenCalledWith(ICON_DRAG_MIME, 'group')
  })
})
