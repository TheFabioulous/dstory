import { useReactFlow } from '@xyflow/react'
import { useState, type PointerEvent } from 'react'
import { GROUP_DEFAULT_SIZE, GROUP_MIN_SIZE } from '../model/factories'
import { rectBetween, snapPoint } from '../model/geometry'
import { useDiagramStore } from '../store/diagramStore'
import { usePreferencesStore } from '../store/preferencesStore'
import { useTranslation } from 'react-i18next'

type Point = { x: number; y: number }

/** En deçà (px à l'écran), un simple clic : cadre de taille par défaut centré sur le clic. */
const CLICK_TOLERANCE = 8

/**
 * Surface posée sur le canevas en mode « tracer un cadre » : cliquer-tirer dessine le cadre,
 * qui englobe ce qu'il recouvre. Le mode se termine au relâchement (Échap l'annule avant).
 */
export function FrameDrawer() {
  const { screenToFlowPosition } = useReactFlow()
  const { t } = useTranslation()
  const addGroup = useDiagramStore((state) => state.addGroup)
  const cancelDrawingFrame = useDiagramStore((state) => state.cancelDrawingFrame)
  const snapToGrid = usePreferencesStore((state) => state.snapToGrid)
  // Coins dans le diagramme, accrochés à la grille quand elle est active.
  const toFlow = (point: Point) => {
    const flow = screenToFlowPosition(point)
    return snapToGrid ? snapPoint(flow) : flow
  }
  // Coins en coordonnées écran (client) ; `origin` : coin de la surface, pour l'aperçu.
  const [drag, setDrag] = useState<{ start: Point; end: Point; origin: Point } | null>(null)

  const client = (event: PointerEvent): Point => ({ x: event.clientX, y: event.clientY })

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    const { left, top } = event.currentTarget.getBoundingClientRect()
    setDrag({ start: client(event), end: client(event), origin: { x: left, y: top } })
  }

  const onPointerMove = (event: PointerEvent) => {
    if (drag) setDrag({ ...drag, end: client(event) })
  }

  const onPointerUp = (event: PointerEvent) => {
    if (!drag) return
    const end = client(event)
    setDrag(null)
    const screen = rectBetween(drag.start, end)
    if (screen.width < CLICK_TOLERANCE && screen.height < CLICK_TOLERANCE) {
      const center = toFlow(end)
      const { width, height } = GROUP_DEFAULT_SIZE
      addGroup({ x: center.x - width / 2, y: center.y - height / 2, width, height })
    } else {
      const rect = rectBetween(toFlow(drag.start), toFlow(end))
      // Pas plus petit que ce que permet le redimensionnement (cf. GroupNode).
      addGroup({
        ...rect,
        width: Math.max(rect.width, GROUP_MIN_SIZE.width),
        height: Math.max(rect.height, GROUP_MIN_SIZE.height),
      })
    }
    cancelDrawingFrame()
  }

  const preview = drag ? rectBetween(drag.start, drag.end) : null

  return (
    <div
      data-testid="frame-drawer"
      aria-label={t('canvas.frameDrawingArea')}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => setDrag(null)}
      className="absolute inset-0 z-10 cursor-crosshair touch-none"
    >
      {drag && preview && (
        <div
          className="pointer-events-none absolute rounded-lg border-2 border-dashed border-blue-500 bg-blue-500/10"
          style={{
            left: preview.x - drag.origin.x,
            top: preview.y - drag.origin.y,
            width: preview.width,
            height: preview.height,
          }}
        />
      )}
    </div>
  )
}
