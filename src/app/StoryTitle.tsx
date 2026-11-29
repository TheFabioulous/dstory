import { Text, TextInput, UnstyledButton } from '@mantine/core'
import { useRef, useState } from 'react'
import { useStoryStore } from '../store/storyStore'

export function StoryTitle() {
  const meta = useStoryStore((state) => state.meta)
  const rename = useStoryStore((state) => state.rename)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const settled = useRef(false)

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
      aria-label="Titre de la story"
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
      aria-label="Renommer la story"
      className="max-w-64 rounded px-1 hover:bg-gray-100 dark:hover:bg-neutral-800"
    >
      <Text className="truncate font-medium">{meta.title}</Text>
    </UnstyledButton>
  )
}
