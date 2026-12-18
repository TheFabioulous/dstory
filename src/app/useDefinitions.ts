import { definitionOf } from '../model/definitions'
import { useStoryStore } from '../store/storyStore'

/** Définitions de la story affichée (story partagée en aperçu, sinon story ouverte). */
export const useDefinitions = () =>
  useStoryStore((state) =>
    state.shared ? state.shared.document.definitions : state.meta?.definitions,
  )

/** Définition d'un nom du dictionnaire, sinon `undefined`. */
export const useDefinition = (name: string) =>
  useStoryStore((state) =>
    definitionOf(state.shared ? state.shared.document.definitions : state.meta?.definitions, name),
  )
