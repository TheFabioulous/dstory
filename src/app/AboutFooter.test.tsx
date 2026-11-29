import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { renderApp } from '../test/render'
import { AboutFooter } from './AboutFooter'

describe('AboutFooter', () => {
  it('ouvre « À propos » avec la licence et le lien vers le code source', async () => {
    renderApp(<AboutFooter />)
    expect(screen.getByRole('link', { name: 'Code source' })).toHaveAttribute(
      'href',
      'https://github.com/TheFabioulous/dstory',
    )
    fireEvent.click(screen.getByRole('button', { name: 'À propos' }))
    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveTextContent('GNU GPL v3.0 ou ultérieure')
    expect(dialog).toHaveTextContent('egon.io')
  })
})
