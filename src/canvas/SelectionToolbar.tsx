import { ActionIcon, Tooltip } from '@mantine/core'
import { NodeToolbar, Position } from '@xyflow/react'
import { SquareDashed } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import { useDiagramStore } from '../store/diagramStore'

/** Bouton « Encadrer » : crée un cadre de groupe ajusté autour des nœuds donnés. */
export function FrameSelectionButton({ ids }: { ids: string[] }) {
  const addGroupAround = useDiagramStore((state) => state.addGroupAround)
  return (
    <Tooltip label="Encadrer dans un groupe">
      <ActionIcon
        variant="default"
        size="md"
        aria-label="Encadrer dans un groupe"
        onClick={() => addGroupAround(ids)}
      >
        <SquareDashed size={16} />
      </ActionIcon>
    </Tooltip>
  )
}

/**
 * Barre au-dessus d’une sélection de plusieurs nœuds (⌘+clic, ou lasso en glissant avec Maj).
 * Un élément seul a sa propre barre (cf. ElementNode).
 */
export function SelectionToolbar() {
  const selected = useDiagramStore(
    useShallow((state) => state.nodes.filter((node) => node.selected).map((node) => node.id)),
  )
  if (selected.length < 2) return null
  return (
    <NodeToolbar nodeId={selected} isVisible position={Position.Top}>
      <FrameSelectionButton ids={selected} />
    </NodeToolbar>
  )
}
