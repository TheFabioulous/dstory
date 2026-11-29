import { useEffect } from 'react'
import { useStoryStore } from '../store/storyStore'

export function useDocumentTitle() {
  const title = useStoryStore((state) => state.meta?.title)
  useEffect(() => {
    document.title = title ? `${title} — dstory` : 'dstory'
  }, [title])
}
