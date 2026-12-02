import { ActionIcon, Badge, NumberInput, Text, TextInput, Tooltip } from '@mantine/core'
import {
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  useInternalNode,
  useReactFlow,
  type EdgeProps,
} from '@xyflow/react'
import { RotateCcw } from 'lucide-react'
import { useRef, useState, type FocusEvent, type KeyboardEvent, type PointerEvent } from 'react'
import { isActivity, type ActivityData, type Bend, type DiagramActivity } from '../model/types'
import { useDiagramStore } from '../store/diagramStore'
import {
  arcParams,
  bendFromPoint,
  bentParams,
  boxOf,
  edgeParams,
  offsetFrom,
  parallelOffset,
  siblingPlace,
  type Box,
} from './floating'
import { useTranslation } from 'react-i18next'
import { useReadOnly } from '../app/readOnly'
import { COLORS } from '../model/colors'
import { ColorButton } from './ColorButton'

/** Distance entre le bord de l'élément source et le centre de la pastille de numéro. */
const NUMBER_OFFSET = 16

type EditorProps = { id: string; data: ActivityData }

function ActivityEditor({ id, data }: EditorProps) {
  const { t } = useTranslation()
  const updateActivity = useDiagramStore((state) => state.updateActivity)
  const setEditingEdge = useDiagramStore((state) => state.setEditingEdge)
  const [label, setLabel] = useState(data.label)
  const [number, setNumber] = useState<number | string>(data.number ?? '')
  const settled = useRef(false)

  const finish = (commit: boolean) => {
    if (settled.current) return
    settled.current = true
    if (commit) {
      const parsed = typeof number === 'number' && number >= 1 ? number : data.number
      updateActivity(id, { label: label.trim(), number: data.number === null ? null : parsed })
    }
    setEditingEdge(null)
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Enter') finish(true)
    if (event.key === 'Escape') finish(false)
  }

  // Valide quand le focus quitte l'éditeur (pas quand il passe du numéro au libellé).
  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) finish(true)
  }

  return (
    <div className="flex items-center gap-1" onBlur={onBlur} onKeyDown={onKeyDown}>
      {data.number !== null && (
        <NumberInput
          size="xs"
          min={1}
          allowDecimal={false}
          hideControls
          aria-label={t('canvas.activityNumber')}
          value={number}
          onChange={setNumber}
          className="w-12"
        />
      )}
      <TextInput
        size="xs"
        autoFocus
        aria-label={t('canvas.activity')}
        placeholder={t('canvas.verbPlaceholder')}
        value={label}
        onChange={(event) => setLabel(event.currentTarget.value)}
        className="w-36"
      />
    </div>
  )
}

/** Seuil (px) au-delà duquel un appui sur le verbe devient un drag de courbure. */
const DRAG_THRESHOLD = 3

/** Tracé, position du verbe et de la pastille de numéro d'une activité. */
function geometry(
  source: Box,
  target: Box,
  bend: Bend | undefined,
  index: number,
  count: number,
  normalSign: number,
) {
  if (bend) {
    // Courbure manuelle : la courbe passe par le point choisi.
    const bent = bentParams(source, target, bend, NUMBER_OFFSET)
    return { path: bent.path, labelX: bent.label.x, labelY: bent.label.y, badge: bent.badge }
  }
  if (count > 1) {
    // Plusieurs activités entre les mêmes éléments : arcs écartés de part et d'autre de l'axe.
    const arc = arcParams(
      source,
      target,
      parallelOffset(index, count),
      normalSign === -1 ? -1 : 1,
      NUMBER_OFFSET,
    )
    return { path: arc.path, labelX: arc.label.x, labelY: arc.label.y, badge: arc.badge }
  }
  const { sx, sy, tx, ty, sourcePos, targetPos } = edgeParams(source, target)
  const [path, labelX, labelY] = getBezierPath({
    sourceX: sx,
    sourceY: sy,
    sourcePosition: sourcePos,
    targetX: tx,
    targetY: ty,
    targetPosition: targetPos,
  })
  return { path, labelX, labelY, badge: offsetFrom({ x: sx, y: sy }, sourcePos, NUMBER_OFFSET) }
}

/**
 * Drag du verbe (ou de la poignée) pour courber l'activité. Un simple clic ou double-clic
 * (moins de DRAG_THRESHOLD px) garde son rôle habituel.
 */
function useBendDrag(id: string, source: Box | null, target: Box | null) {
  const { screenToFlowPosition } = useReactFlow()
  const setBend = useDiagramStore((state) => state.setBend)
  const beginDrag = useDiagramStore((state) => state.beginDrag)
  const endDrag = useDiagramStore((state) => state.endDrag)
  const press = useRef<{ x: number; y: number; moved: boolean } | null>(null)

  return {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      if (event.button !== 0) return
      press.current = { x: event.clientX, y: event.clientY, moved: false }
      event.currentTarget.setPointerCapture(event.pointerId)
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      const current = press.current
      if (!current || !source || !target) return
      if (!current.moved) {
        if (Math.hypot(event.clientX - current.x, event.clientY - current.y) < DRAG_THRESHOLD)
          return
        current.moved = true
        beginDrag()
      }
      const point = screenToFlowPosition({ x: event.clientX, y: event.clientY })
      setBend(id, bendFromPoint(source, target, point))
    },
    onPointerUp: (event: PointerEvent<HTMLElement>) => {
      const current = press.current
      press.current = null
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId)
      }
      if (current?.moved) endDrag()
    },
  }
}

export function ActivityEdge({
  id,
  source,
  target,
  data,
  selected,
  markerEnd,
}: EdgeProps<DiagramActivity>) {
  const sourceBox = boxOf(useInternalNode(source))
  const targetBox = boxOf(useInternalNode(target))
  const { t } = useTranslation()
  const editing = useDiagramStore((state) => state.editingEdgeId === id)
  const setEditingEdge = useDiagramStore((state) => state.setEditingEdge)
  const resetBend = useDiagramStore((state) => state.resetBend)
  const drag = useBendDrag(id, sourceBox, targetBox)
  // Pendant le replay : lecture seule (pas d'édition, de courbure ni de poignée).
  const readOnly = useReadOnly()
  const editHere = () => {
    if (!readOnly) setEditingEdge(id)
  }
  // Chaîne primitive « index/count/sens » : ne re-rend que si la place dans le groupe change.
  const place = useDiagramStore((state) => {
    const { index, count, normalSign } = siblingPlace(state.edges.filter(isActivity), {
      id,
      source,
      target,
    })
    return `${index}/${count}/${normalSign}`
  })

  if (!sourceBox || !targetBox || !data) return null

  const [index, count, normalSign] = place.split('/').map(Number)
  const { path, labelX, labelY, badge } = geometry(
    sourceBox,
    targetBox,
    data.bend,
    index,
    count,
    normalSign,
  )
  const ring = selected ? 'ring-2 ring-blue-500' : ''
  // Positions dynamiques calculées par React Flow : seuls styles inline, inévitables.
  // z-[1001] : au-dessus de la zone cliquable d’un edge sélectionné (z-index 1000).
  const at = (x: number, y: number) => ({
    transform: `translate(-50%, -50%) translate(${x}px, ${y}px)`,
  })
  const labelClass = 'nodrag nopan pointer-events-auto absolute z-[1001]'
  const color = data.color ? COLORS[data.color] : null
  // Activité colorée : sa propre pointe de flèche, même forme que celle de React Flow, colorée par
  // classes (le thème clair / sombre s'applique, y compris à l'export). Les marqueurs de React Flow
  // nommés d'après leur couleur donneraient des identifiants illisibles dans `url(#…)`.
  const arrowId = `dstory-arrow-${id}`

  return (
    <>
      {color && (
        <defs>
          <marker
            id={arrowId}
            className="react-flow__arrowhead"
            markerWidth={18}
            markerHeight={18}
            viewBox="-10 -10 20 20"
            markerUnits="strokeWidth"
            orient="auto-start-reverse"
            refX={0}
            refY={0}
          >
            <polyline
              className={color.arrowClass}
              strokeWidth={1}
              strokeLinecap="round"
              strokeLinejoin="round"
              points="-5,-4 0,0 -5,4 -5,-4"
            />
          </marker>
        </defs>
      )}
      <BaseEdge
        id={id}
        path={path}
        markerEnd={color ? `url(#${arrowId})` : markerEnd}
        className={color?.strokeClass}
      />
      <EdgeLabelRenderer>
        {data.number !== null && !editing && (
          <div
            data-testid="activity-number"
            style={at(badge.x, badge.y)}
            onDoubleClick={editHere}
            className={`${labelClass} rounded-full ${ring}`}
          >
            <Badge circle size="md" className={color?.badgeClass}>
              {data.number}
            </Badge>
          </div>
        )}
        {(editing || data.label || (selected && !readOnly)) && (
          <div
            data-testid="activity-label"
            style={at(labelX, labelY)}
            onDoubleClick={editHere}
            {...(editing || readOnly ? {} : drag)}
            className={`${labelClass} flex items-center gap-1 ${
              editing || data.label
                ? `rounded-md bg-white px-1 py-0.5 dark:bg-neutral-900 ${ring}`
                : ''
            } ${editing || readOnly ? '' : 'cursor-move'}`}
          >
            {editing ? (
              <ActivityEditor id={id} data={data} />
            ) : data.label ? (
              <Text size="xs" className="select-none">
                {data.label}
              </Text>
            ) : (
              // Poignée de courbure d'une activité sans verbe (visible quand elle est sélectionnée).
              <div
                aria-label={t('canvas.bendHandle')}
                className="size-3 rounded-full bg-blue-500"
              />
            )}
            {selected && !editing && !readOnly && (
              // Ne déclenche pas le glisser de courbure du libellé.
              <div onPointerDown={(event) => event.stopPropagation()}>
                <ColorButton ids={[id]} current={data.color ?? null} size="xs" />
              </div>
            )}
            {selected && !editing && !readOnly && data.bend && (
              <Tooltip label={t('canvas.autoBend')}>
                <ActionIcon
                  size="xs"
                  variant="subtle"
                  aria-label={t('canvas.autoBend')}
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={() => resetBend(id)}
                >
                  <RotateCcw size={12} />
                </ActionIcon>
              </Tooltip>
            )}
          </div>
        )}
      </EdgeLabelRenderer>
    </>
  )
}
