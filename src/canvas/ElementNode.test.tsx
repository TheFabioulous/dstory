import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { NodeProps } from '@xyflow/react'
import { beforeEach, describe, expect, it } from 'vitest'
import type { DiagramElement } from '../model/types'
import { useDiagramStore } from '../store/diagramStore'
import { renderApp } from '../test/render'
import { ElementNode } from './ElementNode'

// Rendu isolé du nœud : le drag d3 de React Flow ne fonctionne pas sous jsdom.
const renderNode = (id: string, selected = false) => {
  const node = useDiagramStore.getState().nodes.find((n) => n.id === id) as DiagramElement
  const props = {
    id,
    data: node.data,
    selected,
    type: 'element',
  } as NodeProps<DiagramElement>
  return renderApp(<ElementNode {...props} />)
}

describe('ElementNode', () => {
  let id: string

  beforeEach(() => {
    useDiagramStore.getState().reset()
    id = useDiagramStore.getState().addElement('actor', 'person', { x: 0, y: 0 })
  })

  const label = () =>
    (useDiagramStore.getState().nodes.find((node) => node.id === id) as DiagramElement).data.label

  it('renomme au double-clic puis Entrée', async () => {
    const user = userEvent.setup()
    renderNode(id)
    await user.dblClick(screen.getByText('Personne'))
    const input = screen.getByRole('textbox', { name: 'Libellé' })
    await user.clear(input)
    await user.type(input, 'Client{Enter}')
    expect(label()).toBe('Client')
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  })

  it('annule le renommage avec Échap', async () => {
    const user = userEvent.setup()
    renderNode(id)
    await user.dblClick(screen.getByText('Personne'))
    await user.type(screen.getByRole('textbox', { name: 'Libellé' }), 'xyz{Escape}')
    expect(label()).toBe('Personne')
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  })

  it('affiche ses poignées, agrandies, quand il est sélectionné', () => {
    const handles = (container: HTMLElement) => [
      ...container.querySelectorAll<HTMLElement>('.react-flow__handle'),
    ]
    const idle = renderNode(id).container
    expect(handles(idle).every((h) => h.classList.contains('opacity-0'))).toBe(true)
    idle.remove()
    const selected = handles(renderNode(id, true).container)
    expect(selected).toHaveLength(4)
    for (const handle of selected) {
      expect(handle).toHaveClass('opacity-100', 'size-3')
      expect(handle.style.getPropertyValue('--handle-scale')).toBe('1')
    }
  })

  it('ignore un libellé vide', async () => {
    const user = userEvent.setup()
    renderNode(id)
    await user.dblClick(screen.getByText('Personne'))
    await user.clear(screen.getByRole('textbox', { name: 'Libellé' }))
    await user.keyboard('{Enter}')
    expect(label()).toBe('Personne')
  })
})

describe('ElementNode — poignées pendant une connexion', () => {
  const handlesOf = (container: HTMLElement) => [
    ...container.querySelectorAll<HTMLElement>('.react-flow__handle'),
  ]

  beforeEach(() => useDiagramStore.getState().reset())

  it('masque les poignées d’un acteur quand la source est un acteur', () => {
    const store = useDiagramStore.getState()
    const source = store.addElement('actor', 'person', { x: 0, y: 0 })
    const other = store.addElement('actor', 'group', { x: 200, y: 0 })
    store.startConnecting(source)
    const { container } = renderNode(other)
    expect(handlesOf(container)).toHaveLength(4)
    expect(handlesOf(container).every((h) => h.classList.contains('invisible'))).toBe(true)
  })

  it('garde les poignées d’un objet, cible valide', () => {
    const store = useDiagramStore.getState()
    const source = store.addElement('actor', 'person', { x: 0, y: 0 })
    const doc = store.addElement('workObject', 'document', { x: 200, y: 0 })
    store.startConnecting(source)
    const { container } = renderNode(doc)
    expect(handlesOf(container).some((h) => h.classList.contains('invisible'))).toBe(false)
  })

  it('garde les poignées de la source elle-même', () => {
    const store = useDiagramStore.getState()
    const source = store.addElement('actor', 'person', { x: 0, y: 0 })
    store.startConnecting(source)
    const { container } = renderNode(source)
    expect(handlesOf(container).some((h) => h.classList.contains('invisible'))).toBe(false)
  })
})
