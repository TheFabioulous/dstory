import { Text } from '@mantine/core'

/**
 * « D » en ruban (24×24) : la panse ne revient pas sur la barre, elle se prolonge en flèche
 * vers le haut-gauche, tangente à la courbe (15°), comme une activité qui avance.
 * Bas du D à y = 21,5 ; la flèche dépasse au-dessus de la barre.
 */
const STEM = 'M6 21.5V9.5'
const BOWL = 'M4 19.5h7a7 7 0 0 0 1.81-13.76'
const ARROWHEAD = 'M13.91 1.63 11.71 9.84 4.6 3.54Z'

/** « D » fléché, en bleu. */
export function LogoMark({ size = 22, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden
      className={`shrink-0 text-blue-600 dark:text-blue-400 ${className}`}
    >
      <g fill="none" stroke="currentColor" strokeWidth={4}>
        <path d={STEM} />
        <path d={BOWL} />
      </g>
      <path fill="currentColor" d={ARROWHEAD} />
    </svg>
  )
}

/**
 * Logo du header : le « D » fléché suivi de « Story », alignés sur la ligne de base.
 * D de 22 px ≈ hauteur des majuscules d’un texte de 24 px (0,705 em en police système). Le flex
 * aligne le bas du SVG sur la ligne de base : on le descend de 2,5 unités sur 24 (≈ 2,3 px) pour y
 * poser le bas du D.
 */
export function Logo() {
  // -translate-y-px : centre optiquement « D + Story » (majuscules) sur la ligne du header.
  return (
    <div role="img" aria-label="DStory" className="flex -translate-y-px items-baseline select-none">
      <LogoMark className="translate-y-[2.29px]" />
      <Text aria-hidden className="text-[24px] leading-none font-semibold tracking-tight">
        Story
      </Text>
    </div>
  )
}
