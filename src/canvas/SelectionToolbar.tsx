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
import { useTranslation } from 'react-i18next'
import { useShallow } from 'zustand/react/shallow'
import {
  alignRects,
  distributeRects,
  nodeRect,
  type AlignMode,
  type Delta,
} from '../model/geometry'
import type { ColorKey } from '../model/colors'
import { isActivity, isElement, isGroup } from '../model/types'
import { useDiagramStore } from '../store/diagramStore'
import { ColorButton } from './ColorButton'

/** Bouton « Encadrer » : crée un cadre de groupe ajusté autour des nœuds donnés. */
export function FrameSelectionButton({ ids }: { ids: string[] }) {
  const addGroupAround = useDiagramStore((state) => state.addGroupAround)
  const { t } = useTranslation()
  return (
    <Tooltip label={t('canvas.frameSelection')}>
      <ActionIcon
        variant="default"
        size="md"
        aria-label={t('canvas.frameSelection')}
        onClick={() => addGroupAround(ids)}
      >
        <SquareDashed size={16} />
      </ActionIcon>
    </Tooltip>
  )
}

const ALIGNMENTS: { mode: AlignMode; Icon: LucideIcon }[] = [
  { mode: 'left', Icon: AlignStartVertical },
  { mode: 'center', Icon: AlignCenterVertical },
  { mode: 'right', Icon: AlignEndVertical },
  { mode: 'top', Icon: AlignStartHorizontal },
  { mode: 'middle', Icon: AlignCenterHorizontal },
  { mode: 'bottom', Icon: AlignEndHorizontal },
]

/** Menu « Aligner » : alignement sur la boîte englobante, répartition à partir de 3 nœuds. */
function AlignMenu({ ids }: { ids: string[] }) {
  const moveNodes = useDiagramStore((state) => state.moveNodes)
  const { t } = useTranslation()

  const apply = (compute: (rects: ReturnType<typeof nodeRect>[]) => Delta[]) => {
    const wanted = new Set(ids)
    const nodes = useDiagramStore.getState().nodes.filter((node) => wanted.has(node.id))
    const deltas = compute(nodes.map(nodeRect))
    moveNodes(new Map(nodes.map((node, i) => [node.id, deltas[i]])))
  }

  return (
    <Menu position="bottom" withinPortal shadow="md">
      <Menu.Target>
        <Tooltip label={t('align.menu')}>
          <ActionIcon variant="default" size="md" aria-label={t('align.menu')}>
            <AlignStartVertical size={16} />
          </ActionIcon>
        </Tooltip>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Label>{t('align.align')}</Menu.Label>
        {ALIGNMENTS.map(({ mode, Icon }) => (
          <Menu.Item
            key={mode}
            leftSection={<Icon size={16} />}
            onClick={() => apply((rects) => alignRects(rects, mode))}
          >
            {t(`align.${mode}`)}
          </Menu.Item>
        ))}
        <Menu.Divider />
        <Menu.Label>{t('align.distribute')}</Menu.Label>
        <Menu.Item
          leftSection={<AlignHorizontalSpaceAround size={16} />}
          disabled={ids.length < 3}
          onClick={() => apply((rects) => distributeRects(rects, 'horizontal'))}
        >
          {t('align.horizontal')}
        </Menu.Item>
        <Menu.Item
          leftSection={<AlignVerticalSpaceAround size={16} />}
          disabled={ids.length < 3}
          onClick={() => apply((rects) => distributeRects(rects, 'vertical'))}
        >
          {t('align.vertical')}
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
  // Éléments, cadres et activités sélectionnés (les annotations n'ont pas de couleur), « id:couleur ».
  const colorable = useDiagramStore(
    useShallow((state) => [
      ...state.nodes
        .filter((node) => node.selected && (isElement(node) || isGroup(node)))
        .map(
          (node) => `${node.id}:${((isElement(node) || isGroup(node)) && node.data.color) || ''}`,
        ),
      ...state.edges
        .filter((edge) => edge.selected && isActivity(edge))
        .map((edge) => `${edge.id}:${(isActivity(edge) && edge.data?.color) || ''}`),
    ]),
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
