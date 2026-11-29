import { useMemo } from 'react'
import { replaySteps, replayView } from '../model/replay'
import { useDiagramStore } from '../store/diagramStore'
import { useReplayStore } from '../store/replayStore'

/** État du replay et vue calculée (ensembles visibles / courants) pour l'étape courante. */
export function useReplay() {
  const nodes = useDiagramStore((state) => state.nodes)
  const edges = useDiagramStore((state) => state.edges)
  const active = useReplayStore((state) => state.active)
  const step = useReplayStore((state) => state.step)
  const steps = useMemo(() => replaySteps(edges), [edges])
  const view = useMemo(
    () => (active ? replayView(step, nodes, edges, steps) : null),
    [active, step, nodes, edges, steps],
  )
  return { active, step, count: steps.count, view }
}
