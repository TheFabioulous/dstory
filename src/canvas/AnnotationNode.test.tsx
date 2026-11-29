import type { NodeProps } from '@xyflow/react'
import { beforeEach, describe, expect, it } from 'vitest'
import type { DiagramAnnotation } from '../model/types'
import { useDiagramStore } from '../store/diagramStore'
import { renderApp } from '../test/render'
import { AnnotationNode } from './AnnotationNode'

const renderAnnotation = (id: string, selected: boolean) => {
  const node = useDiagramStore.getState().nodes.find((n) => n.id === id) as DiagramAnnotation
  const props = {
    id,
    data: node.data,
    selected,
    type: 'annotation',
  } as NodeProps<DiagramAnnotation>
  return renderApp(<AnnotationNode {...props} />).container
}

const handlesOf = (container: HTMLElement) => [
  ...container.querySelectorAll<HTMLElement>('.react-flow__handle'),
]

describe('AnnotationNode', () => {
  let id: string

  beforeEach(() => {
    useDiagramStore.getState().reset()
    id = useDiagramStore.getState().addAnnotation({ x: 0, y: 0 })
  })

  it('a les mêmes poignées que les éléments : agrandies, visibles une fois sélectionnée', () => {
    const idle = renderAnnotation(id, false)
    expect(handlesOf(idle).every((h) => h.classList.contains('opacity-0'))).toBe(true)
    idle.remove()
    const selected = handlesOf(renderAnnotation(id, true))
    expect(selected).toHaveLength(4)
    for (const handle of selected) {
      expect(handle).toHaveClass('size-3', 'opacity-100')
      expect(handle.style.getPropertyValue('--handle-scale')).toBe('1')
    }
  })
})
