import { ActionIcon, Button, Paper, Text, Tooltip } from '@mantine/core'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useReplayStore } from '../store/replayStore'
import type { Replay } from './useReplay'

/** Barre d'étapes du replay (précédent / « Étape n / N », « Début », « Fin » / suivant / quitter). */
export function ReplayBar({ replay }: { replay: Replay }) {
  const { count } = replay
  const step = useReplayStore((state) => state.step)
  const next = useReplayStore((state) => state.next)
  const prev = useReplayStore((state) => state.prev)
  const stop = useReplayStore((state) => state.stop)
  const { t } = useTranslation()

  return (
    <Paper shadow="md" withBorder className="flex items-center gap-2 px-3 py-2">
      <Tooltip label={t('replay.previousHint')}>
        <ActionIcon
          variant="subtle"
          aria-label={t('replay.previous')}
          onClick={prev}
          disabled={step <= 1}
        >
          <ChevronLeft size={18} />
        </ActionIcon>
      </Tooltip>
      <Text size="sm" className="min-w-24 text-center font-medium" aria-live="polite">
        {replay.phase === 'start'
          ? t('replay.start')
          : replay.phase === 'end'
            ? t('replay.end')
            : t('replay.step', { step: replay.storyStep, count: replay.storyCount })}
      </Text>
      <Tooltip label={t('replay.nextHint')}>
        <ActionIcon
          variant="subtle"
          aria-label={t('replay.next')}
          onClick={() => next(count)}
          disabled={step >= count}
        >
          <ChevronRight size={18} />
        </ActionIcon>
      </Tooltip>
      <Button size="xs" variant="default" onClick={stop}>
        {t('common.quit')}
      </Button>
    </Paper>
  )
}
