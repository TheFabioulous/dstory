import { Notification } from '@mantine/core'
import { Info } from 'lucide-react'
import { useStoryStore } from '../store/storyStore'

/** Avertissement non bloquant (réparation d'une story au chargement, import egon…). */
export function StoryNotice() {
  const notice = useStoryStore((state) => state.notice)
  const clearNotice = useStoryStore((state) => state.clearNotice)
  if (!notice) return null
  return (
    <Notification
      icon={<Info size={16} />}
      color="yellow"
      title={notice.title}
      onClose={clearNotice}
      className="fixed right-4 bottom-4 z-[2000] w-96 max-w-[calc(100vw-2rem)]"
    >
      {notice.message}
    </Notification>
  )
}
