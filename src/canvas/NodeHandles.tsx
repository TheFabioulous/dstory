import { Handle, Position, useConnection, useViewportStore } from '@xyflow/react'
import type { CSSProperties } from 'react'
import { canConnect } from '../model/activities'
import { useDiagramStore } from '../store/diagramStore'
import { useReplayStore } from '../store/replayStore'

const HANDLES = [Position.Top, Position.Right, Position.Bottom, Position.Left]

/**
 * Poignée de 12 px, grossie au survol, avec une zone de clic invisible d'environ 28 px
 * (pseudo-élément) : plus facile à attraper qu'un point de 6 px.
 */
const HANDLE_CLASS =
  "size-3 scale-(--handle-scale) border-2 border-white bg-blue-500 transition-[opacity,scale] hover:scale-[calc(var(--handle-scale)*1.5)] dark:border-gray-900 before:absolute before:-inset-2 before:rounded-full before:content-['']"

/** Dézoomé, la poignée garde une taille utilisable à l'écran (jusqu'à ×2,5), par paliers de ¼. */
const handleScale = (zoom: number) => Math.round(Math.min(Math.max(1 / zoom, 1), 2.5) * 4) / 4

/**
 * Les quatre poignées de liaison d'un nœud (élément ou annotation), dans un parent `group` :
 * visibles au survol et quand le nœud est sélectionné ; masquées pendant le replay et quand
 * le nœud ne peut pas recevoir la liaison en cours (ex. acteur → acteur).
 */
export function NodeHandles({ id, selected }: { id: string; selected: boolean }) {
  const scale = useViewportStore((state) => handleScale(state.transform[2]))
  const replaying = useReplayStore((state) => state.active)
  // Source de la liaison en cours : glisser depuis une poignée, ou mode « Connecter ».
  const dragSourceId = useConnection((connection) =>
    connection.inProgress ? connection.fromNode.id : null,
  )
  const connectingFrom = useDiagramStore((state) => state.connectingFrom)
  const sourceId = dragSourceId ?? connectingFrom
  const invalidTarget = useDiagramStore((state) => {
    if (!sourceId || sourceId === id) return false
    const source = state.nodes.find((node) => node.id === sourceId)
    const self = state.nodes.find((node) => node.id === id)
    return !canConnect(source, self)
  })
  const hidden = invalidTarget || replaying

  return HANDLES.map((position) => (
    <Handle
      key={position}
      id={position}
      type="source"
      position={position}
      isConnectableEnd={!hidden}
      style={{ '--handle-scale': scale } as CSSProperties}
      className={`${HANDLE_CLASS} ${
        hidden ? 'invisible' : selected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
      }`}
    />
  ))
}
