import { Text, TextInput, UnstyledButton } from '@mantine/core'
import { Pencil } from 'lucide-react'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useStoryStore } from '../store/storyStore'

export function StoryTitle() {
  const meta = useStoryStore((state) => state.meta)
  const rename = useStoryStore((state) => state.rename)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const settled = useRef(false)
  const { t } = useTranslation()
  const sharedTitle = useStoryStore((state) => state.shared?.document.title)

  // Aperçu d'une story partagée : son titre, non modifiable.
  if (sharedTitle !== undefined)
    return <Text className="max-w-72 min-w-24 truncate px-1 font-medium">{sharedTitle}</Text>
  if (!meta) return null

  const start = () => {
    settled.current = false
    setDraft(meta.title)
    setEditing(true)
  }

  const finish = (commit: boolean) => {
    if (settled.current) return
    settled.current = true
    if (commit) rename(meta.id, draft)
    setEditing(false)
  }

  return editing ? (
    <TextInput
      size="xs"
      autoFocus
      aria-label={t('toolbar.storyTitle')}
      value={draft}
      onChange={(event) => setDraft(event.currentTarget.value)}
      onFocus={(event) => event.currentTarget.select()}
      onBlur={() => finish(true)}
      onKeyDown={(event) => {
        if (event.key === 'Enter') finish(true)
        if (event.key === 'Escape') finish(false)
      }}
      className="w-64"
    />
  ) : (
    <UnstyledButton
      onClick={start}
      aria-label={t('toolbar.renameStory')}
      className="group flex max-w-72 min-w-24 items-center gap-1.5 rounded px-1 hover:bg-gray-100 dark:hover:bg-neutral-800"
    >
      <Text className="truncate font-medium">{meta.title}</Text>
      {/* Indique que le titre se renomme d'un clic. */}
      <Pencil
        size={14}
        aria-hidden
        className="shrink-0 text-gray-400 group-hover:text-gray-700 dark:text-gray-500 dark:group-hover:text-gray-200"
      />
    </UnstyledButton>
  )
}
