import { act, fireEvent, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ICON_DRAG_MIME, iconLabel } from '../model/icons'
import { DEFAULT_ICON_SET } from '../model/iconSet'
import { useDiagramStore } from '../store/diagramStore'
import { renderApp } from '../test/render'
import { Palette } from './Palette'

describe('Palette', () => {
  beforeEach(() => useDiagramStore.getState().reset())

  it('affiche le jeu d’icônes de la story', () => {
    renderApp(<Palette />)
    for (const icon of [...DEFAULT_ICON_SET.actors, ...DEFAULT_ICON_SET.workObjects]) {
      expect(screen.getByRole('button', { name: iconLabel(icon) })).toBeInTheDocument()
    }
    expect(screen.queryByRole('button', { name: 'Livre' })).not.toBeInTheDocument()
  })

  it('suit les changements du jeu d’icônes', () => {
    renderApp(<Palette />)
    act(() => useDiagramStore.getState().setIconSet({ actors: ['book'], workObjects: ['euro'] }))
    expect(screen.getByRole('button', { name: 'Livre' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Personne' })).not.toBeInTheDocument()
  })

  it('expose le type et la clé d’icône dans le dataTransfer', () => {
    renderApp(<Palette />)
    const setData = vi.fn()
    fireEvent.dragStart(screen.getByRole('button', { name: 'Groupe' }), {
      dataTransfer: { setData, effectAllowed: 'none' },
    })
    expect(setData).toHaveBeenCalledWith(ICON_DRAG_MIME, 'actor:group')
  })

  it('configure le jeu d’icônes dans une modale', async () => {
    renderApp(<Palette />)
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter des acteurs' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.change(within(dialog).getByRole('textbox', { name: 'Rechercher une icône' }), {
      target: { value: 'book' },
    })
    // Une icône peut être proposée à la fois comme acteur et comme objet.
    const row = within(dialog).getByRole('group', { name: 'Types de l’icône Livre' })
    fireEvent.click(within(row).getByLabelText('Acteur'))
    fireEvent.click(within(row).getByLabelText('Objet'))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Appliquer' }))
    const { iconSet } = useDiagramStore.getState()
    expect(iconSet.actors).toEqual(['person', 'group', 'system', 'book'])
    expect(iconSet.workObjects.at(-1)).toBe('book')
  })

  it('active le tracé d’un cadre au clic sur l’outil, et le désactive au second clic', () => {
    renderApp(<Palette />)
    const tool = screen.getByRole('button', { name: /Cadre de groupe/ })
    fireEvent.click(tool)
    expect(useDiagramStore.getState().drawingFrame).toBe(true)
    expect(tool).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(tool)
    expect(useDiagramStore.getState().drawingFrame).toBe(false)
  })
})
