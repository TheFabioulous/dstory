import { useMemo } from 'react'
import { replaySteps, replayView } from '../model/replay'
import { storySteps } from '../model/storyText'
import { useDiagramStore } from '../store/diagramStore'
import { useReplayStore } from '../store/replayStore'
import { useStoryStore } from '../store/storyStore'

/** Étape affichée : la phrase de début, une étape du récit, ou la phrase de fin. */
export type ReplayPhase = 'start' | 'story' | 'end'

/**
 * État du replay et vue calculée (ensembles visibles / courants) pour l'étape courante.
 * Si la story a une phrase de début (de fin), le replay commence (se termine) par elle : canevas
 * vide au début, tout le récit à la fin.
 */
export function useReplay() {
  const nodes = useDiagramStore((state) => state.nodes)
  const edges = useDiagramStore((state) => state.edges)
  const active = useReplayStore((state) => state.active)
  const step = useReplayStore((state) => state.step)
  const characteristics = useStoryStore((state) =>
    state.shared ? state.shared.document.characteristics : state.meta?.characteristics,
  )
  const steps = useMemo(() => replaySteps(edges), [edges])
  // Phrases de chaque étape, calculées seulement pendant le replay.
  const sentences = useMemo(() => (active ? storySteps(nodes, edges) : []), [active, nodes, edges])
  // Sans activité numérotée, pas de replay (ni début ni fin à raconter).
  const start = (steps.count > 0 && characteristics?.start?.trim()) || null
  const end = (steps.count > 0 && characteristics?.end?.trim()) || null
  const intro = start ? 1 : 0
  const count = steps.count + intro + (end ? 1 : 0)
  const phase: ReplayPhase = start && step === 1 ? 'start' : end && step === count ? 'end' : 'story'
  const storyStep = step - intro

  const view = useMemo(() => {
    if (!active) return null
    if (phase === 'start') return replayView(0, nodes, edges, steps)
    if (phase === 'end') {
      // Tout le récit, sans étape mise en avant.
      const all = replayView(steps.count, nodes, edges, steps)
      return { ...all, currentNodes: new Set<string>(), currentEdges: new Set<string>() }
    }
    return replayView(storyStep, nodes, edges, steps)
  }, [active, phase, storyStep, nodes, edges, steps])

  return {
    active,
    step,
    count,
    view,
    phase,
    /** Étape du récit (1…storyCount) quand `phase` vaut `story`. */
    storyStep,
    storyCount: steps.count,
    /** Phrase à afficher : début, fin, ou phrase(s) de l'étape courante du récit. */
    sentence:
      phase === 'start'
        ? start
        : phase === 'end'
          ? end
          : (sentences.find((entry) => entry.step === storyStep)?.sentences.join(' ') ?? null),
  }
}

export type Replay = ReturnType<typeof useReplay>
