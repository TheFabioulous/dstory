import { describe, expect, it } from 'vitest'
import { splitWrappedText } from './themedFrame'
import { removeOverflowMasks, svgDataUrl } from './vectorExport'

const parseSvg = (markup: string) =>
  new DOMParser().parseFromString(markup, 'image/svg+xml').documentElement

describe('removeOverflowMasks', () => {
  it('retire les masques posés par dom-to-svg pour overflow: hidden', () => {
    const svg = parseSvg(
      '<svg xmlns="http://www.w3.org/2000/svg"><g mask="url(#m)"><mask id="m"><rect/></mask>' +
        '<path id="p"/></g></svg>',
    )
    removeOverflowMasks(svg)
    expect(svg.querySelector('mask')).toBeNull()
    expect(svg.querySelector('g')!.hasAttribute('mask')).toBe(false)
    expect(svg.querySelector('#p')).not.toBeNull()
  })
})

describe('splitWrappedText', () => {
  it('découpe un texte multi-ligne en mots et retours à la ligne', () => {
    const root = document.createElement('div')
    root.innerHTML = '<p>Stock à vérifier\nchaque matin</p><span>Client</span>'
    splitWrappedText(root)
    expect(root.querySelector('p')!.innerHTML).toBe(
      '<span>Stock</span> <span>à</span> <span>vérifier</span><br><span>chaque</span> <span>matin</span>',
    )
    // Un texte sur une ligne reste tel quel.
    expect(root.lastElementChild!.innerHTML).toBe('Client')
  })
})

describe('svgDataUrl', () => {
  it('encode le SVG en data URL', () => {
    expect(svgDataUrl('<svg/>')).toBe('data:image/svg+xml;charset=utf-8,%3Csvg%2F%3E')
  })
})
