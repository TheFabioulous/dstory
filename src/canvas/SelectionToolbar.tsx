import { ActionIcon, Menu, Tooltip } from '@mantine/core'
import { NodeToolbar, Position } from '@xyflow/react'
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalSpaceAround,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalSpaceAround,
  SquareDashed,
  type LucideIcon,
} from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import {
  alignRects,
  distributeRects,
  nodeRect,
  type AlignMode,
  type Delta,
} from '../model/geometry'
import type { ColorKey } from '../model/colors'
import { isElement, isGroup } from '../model/types'
import { useDiagramStore } from '../store/diagramStore'
import { ColorButton } from './ColorButton'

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

const ALIGNMENTS: { mode: AlignMode; label: string; Icon: LucideIcon }[] = [
  { mode: 'left', label: 'Aligner à gauche', Icon: AlignStartVertical },
  { mode: 'center', label: 'Centrer horizontalement', Icon: AlignCenterVertical },
  { mode: 'right', label: 'Aligner à droite', Icon: AlignEndVertical },
  { mode: 'top', label: 'Aligner en haut', Icon: AlignStartHorizontal },
  { mode: 'middle', label: 'Centrer verticalement', Icon: AlignCenterHorizontal },
  { mode: 'bottom', label: 'Aligner en bas', Icon: AlignEndHorizontal },
]

/** Menu « Aligner » : alignement sur la boîte englobante, répartition à partir de 3 nœuds. */
function AlignMenu({ ids }: { ids: string[] }) {
  const moveNodes = useDiagramStore((state) => state.moveNodes)

  const apply = (compute: (rects: ReturnType<typeof nodeRect>[]) => Delta[]) => {
    const wanted = new Set(ids)
    const nodes = useDiagramStore.getState().nodes.filter((node) => wanted.has(node.id))
    const deltas = compute(nodes.map(nodeRect))
    moveNodes(new Map(nodes.map((node, i) => [node.id, deltas[i]])))
  }

  return (
    <Menu position="bottom" withinPortal shadow="md">
      <Menu.Target>
        <Tooltip label="Aligner / répartir">
          <ActionIcon variant="default" size="md" aria-label="Aligner / répartir">
            <AlignStartVertical size={16} />
          </ActionIcon>
        </Tooltip>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Label>Aligner</Menu.Label>
        {ALIGNMENTS.map(({ mode, label, Icon }) => (
          <Menu.Item
            key={mode}
            leftSection={<Icon size={16} />}
            onClick={() => apply((rects) => alignRects(rects, mode))}
          >
            {label}
          </Menu.Item>
        ))}
        <Menu.Divider />
        <Menu.Label>Répartir (3 éléments ou plus)</Menu.Label>
        <Menu.Item
          leftSection={<AlignHorizontalSpaceAround size={16} />}
          disabled={ids.length < 3}
          onClick={() => apply((rects) => distributeRects(rects, 'horizontal'))}
        >
          Répartir horizontalement
        </Menu.Item>
        <Menu.Item
          leftSection={<AlignVerticalSpaceAround size={16} />}
          disabled={ids.length < 3}
          onClick={() => apply((rects) => distributeRects(rects, 'vertical'))}
        >
          Répartir verticalement
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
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
  // Éléments et cadres sélectionnés (les annotations n'ont pas de couleur), et leur couleur commune.
  const colorable = useDiagramStore(
    useShallow((state) =>
      state.nodes
        .filter((node) => node.selected && (isElement(node) || isGroup(node)))
        .map(
          (node) => `${node.id}:${((isElement(node) || isGroup(node)) && node.data.color) || ''}`,
        ),
    ),
  )
  if (selected.length < 2) return null
  const colorIds = colorable.map((entry) => entry.split(':')[0])
  const colors = new Set(colorable.map((entry) => entry.split(':')[1]))
  const common = colors.size === 1 ? ([...colors][0] as ColorKey | '') || null : undefined
  return (
    <NodeToolbar nodeId={selected} isVisible position={Position.Top}>
      <div className="flex gap-1">
        <AlignMenu ids={selected} />
        {colorIds.length > 0 && <ColorButton ids={colorIds} current={common} />}
        <FrameSelectionButton ids={selected} />
      </div>
    </NodeToolbar>
  )
}
