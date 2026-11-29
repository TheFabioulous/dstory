import { describe, expect, it } from 'vitest'
import { hexifySvgColors, type ColorResolver, type Rgba } from './hexColors'

// Résolveur simulé (jsdom n'a pas de canvas) : quelques couleurs connues.
const KNOWN: Record<string, Rgba> = {
  'oklch(0.577 0.245 27.325)': [231, 0, 11, 255],
  'rgb(255, 255, 255)': [255, 255, 255, 255],
  'oklab(0.637 0.21 0.1 / 0.05)': [251, 44, 54, 13],
}
const resolve: ColorResolver = (css) => KNOWN[css] ?? null

const svgOf = (markup: string) =>
  new DOMParser().parseFromString(
    `<svg xmlns="http://www.w3.org/2000/svg">${markup}</svg>`,
    'image/svg+xml',
  ).documentElement

describe('couleurs hexadécimales à l’export SVG', () => {
  it('convertit fill, stroke et color en #rrggbb', () => {
    const svg = svgOf(
      '<path fill="oklch(0.577 0.245 27.325)" stroke="rgb(255, 255, 255)" color="oklch(0.577 0.245 27.325)"/>',
    )
    hexifySvgColors(svg, resolve)
    const path = svg.querySelector('path')!
    expect(path.getAttribute('fill')).toBe('#e7000b')
    expect(path.getAttribute('stroke')).toBe('#ffffff')
    expect(path.getAttribute('color')).toBe('#e7000b')
  })

  it('reporte la transparence dans l’opacité, multipliée par celle déjà présente', () => {
    const svg = svgOf('<rect fill="oklab(0.637 0.21 0.1 / 0.05)" fill-opacity="0.5"/>')
    hexifySvgColors(svg, resolve)
    const rect = svg.querySelector('rect')!
    expect(rect.getAttribute('fill')).toBe('#fb2c36')
    expect(rect.getAttribute('fill-opacity')).toBe('0.025')
  })

  it('laisse les valeurs qui ne sont pas des couleurs', () => {
    const svg = svgOf('<path fill="none" stroke="currentColor"/><use fill="url(#a)"/>')
    hexifySvgColors(svg, resolve)
    expect(svg.querySelector('path')!.getAttribute('fill')).toBe('none')
    expect(svg.querySelector('path')!.getAttribute('stroke')).toBe('currentColor')
    expect(svg.querySelector('use')!.getAttribute('fill')).toBe('url(#a)')
  })

  it('utilise #rrggbbaa pour une couleur translucide sans attribut d’opacité (color)', () => {
    const svg = svgOf('<g color="oklab(0.637 0.21 0.1 / 0.05)"/>')
    hexifySvgColors(svg, resolve)
    expect(svg.querySelector('g')!.getAttribute('color')).toBe('#fb2c360d')
  })
})
