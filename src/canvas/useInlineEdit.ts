import { useRef, useState } from 'react'

/**
 * Édition en place d'un texte : `start` ouvre l'éditeur, `finish(true)` valide, `finish(false)`
 * annule. Ignore le second appel (ex. Entrée suivie du blur provoqué par le démontage).
 */
export function useInlineEdit(current: string, commit: (value: string) => void) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(current)
  const settled = useRef(false)

  return {
    editing,
    draft,
    setDraft,
    start: () => {
      settled.current = false
      setDraft(current)
      setEditing(true)
    },
    finish: (save: boolean) => {
      if (settled.current) return
      settled.current = true
      if (save) commit(draft)
      setEditing(false)
    },
  }
}
