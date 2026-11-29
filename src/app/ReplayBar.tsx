import { ActionIcon, Button, Paper, Text, Tooltip } from '@mantine/core'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useReplayStore } from '../store/replayStore'

/** Barre d'étapes du replay (précédent / « Étape n / N » / suivant / quitter). */
export function ReplayBar({ count }: { count: number }) {
  const step = useReplayStore((state) => state.step)
  const next = useReplayStore((state) => state.next)
  const prev = useReplayStore((state) => state.prev)
  const stop = useReplayStore((state) => state.stop)

  return (
    <Paper shadow="md" withBorder className="flex items-center gap-2 px-3 py-2">
      <Tooltip label="Étape précédente (←)">
        <ActionIcon
          variant="subtle"
          aria-label="Étape précédente"
          onClick={prev}
          disabled={step <= 1}
        >
          <ChevronLeft size={18} />
        </ActionIcon>
      </Tooltip>
      <Text size="sm" className="min-w-24 text-center font-medium" aria-live="polite">
        Étape {step} / {count}
      </Text>
      <Tooltip label="Étape suivante (→)">
        <ActionIcon
          variant="subtle"
          aria-label="Étape suivante"
          onClick={() => next(count)}
          disabled={step >= count}
        >
          <ChevronRight size={18} />
        </ActionIcon>
      </Tooltip>
      <Button size="xs" variant="default" onClick={stop}>
        Quitter
      </Button>
    </Paper>
  )
}
