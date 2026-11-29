import { fireEvent, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useStoryStore } from '../store/storyStore'
import { renderApp } from '../test/render'
import { StoryFolder } from './StoryFolder'

const meta = { id: 's1', title: 'Commande', createdAt: '', updatedAt: '' }

describe('StoryFolder', () => {
  beforeEach(() =>
    useStoryStore.setState({
      meta,
      folders: [{ id: 'f1', name: 'Logistique' }],
      stories: [{ id: 's1', title: 'Commande', updatedAt: '', folderId: 'f1', error: null }],
    }),
  )

  it('affiche le dossier de la story ouverte et ouvre la liste au clic', () => {
    const onOpen = vi.fn()
    renderApp(<StoryFolder onOpen={onOpen} />)
    fireEvent.click(screen.getByRole('button', { name: /Dossier Logistique/ }))
    expect(onOpen).toHaveBeenCalled()
  })

  it('n’affiche rien pour une story hors dossier', () => {
    useStoryStore.setState({
      stories: [{ id: 's1', title: 'Commande', updatedAt: '', error: null }],
    })
    const { container } = renderApp(<StoryFolder onOpen={() => {}} />)
    expect(container.textContent).not.toContain('Logistique')
  })
})
