/**
 * Fichiers egon de test, écrits pour DStory d'après le format documenté d'egon.io
 * (structure { iconSet, domainStory: { businessObjects } }, x / y = coin haut-gauche, 75×75).
 */
export const egonStory = {
  iconSet: { name: 'default', actors: {}, workObjects: {} },
  domainStory: {
    title: 'Commande en ligne',
    description: 'Story de test',
    version: '4.0.0',
    businessObjects: [
      {
        id: 'shape_client',
        type: 'domainStory:actorPerson',
        name: 'Client',
        description: 'Personne qui commande du matériel.',
        x: 100,
        y: 100,
        pickedColor: 'black',
      },
      {
        id: 'shape_vendeur',
        type: 'domainStory:actorGroup',
        name: 'Vendeurs',
        x: 500,
        y: 100,
        pickedColor: 'black',
      },
      {
        id: 'shape_commande',
        type: 'domainStory:workObjectDocument',
        name: 'Commande',
        x: 300,
        y: 100,
        pickedColor: 'black',
      },
      {
        id: 'shape_appel',
        type: 'domainStory:workObjectCall',
        name: '',
        x: 300,
        y: 300,
        pickedColor: '#e92323ff',
      },
      { id: 'shape_crayon', type: 'domainStory:workObjectLicorne', name: '', x: 700, y: 100 },
      // Icône intégrée hors palette, utilisée comme acteur (egon le permet).
      { id: 'shape_livre', type: 'domainStory:actorBook', name: 'Archiviste', x: 900, y: 100 },
      {
        id: 'shape_cadre',
        type: 'domainStory:group',
        name: 'Front office',
        x: 50,
        y: 50,
        width: 400,
        height: 200,
        pickedColor: '#1d4ed8',
      },
      {
        id: 'shape_note',
        type: 'domainStory:textAnnotation',
        text: 'À valider',
        x: 600,
        y: 300,
        pickedColor: '#f59e0b',
        width: 100,
        height: 30,
      },
      {
        id: 'connection_1',
        type: 'domainStory:activity',
        name: 'envoie',
        number: 1,
        source: 'shape_client',
        target: 'shape_commande',
        pickedColor: '#22c55e',
        waypoints: [
          { x: 175, y: 137, original: { x: 137.5, y: 137.5 } },
          { x: 300, y: 137, original: { x: 337.5, y: 137.5 } },
        ],
      },
      {
        id: 'connection_2',
        type: 'domainStory:activity',
        name: 'à',
        number: null,
        source: 'shape_commande',
        target: 'shape_vendeur',
        waypoints: [
          { x: 375, y: 137 },
          { x: 500, y: 137 },
        ],
      },
      {
        id: 'connection_3',
        type: 'domainStory:activity',
        name: 'appelle',
        number: null,
        source: 'shape_vendeur',
        target: 'shape_appel',
        // Coude marqué : point intermédiaire bien au-dessous de la droite vendeur → appel.
        waypoints: [
          { x: 537.5, y: 175, original: { x: 537.5, y: 137.5 } },
          { x: 537.5, y: 450 },
          { x: 375, y: 337.5, original: { x: 337.5, y: 337.5 } },
        ],
      },
      {
        id: 'connection_4',
        type: 'domainStory:activity',
        name: 'parle',
        number: 2,
        source: 'shape_client',
        target: 'shape_vendeur',
        waypoints: [
          { x: 137.5, y: 137.5 },
          { x: 537.5, y: 137.5 },
        ],
      },
      {
        id: 'connection_5',
        type: 'domainStory:connection',
        source: 'shape_note',
        target: 'shape_crayon',
        pickedColor: '#e92323ff',
        waypoints: [],
      },
      {
        id: 'connection_6',
        type: 'domainStory:connection',
        source: 'shape_client',
        target: 'shape_commande',
        waypoints: [],
      },
    ],
  },
}

/** Échappements qu'egon applique au texte caché dans son SVG. */
const sanitize = (text: string) =>
  text.replaceAll('--', '––').replaceAll('<', '%3C').replaceAll('>', '%3E')

/**
 * Même story dans un .egn.svg, écrit comme egon le fait : un <text> caché juste avant </svg>,
 * contenant « %3CDST%3E », le JSON (indenté, chevrons encodés, guillemets bruts) et « %3C/DST%3E ».
 */
export const egonSvg = (story: unknown = egonStory) =>
  '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><g><rect width="10" height="10"/></g>' +
  "\n<text class='hiddenDomainStory' style='font-size: 0'>\n\n" +
  sanitize('<DST>') +
  sanitize(JSON.stringify(story, null, 2)) +
  sanitize('</DST>') +
  '\n\n</text>\n</svg>'

/** Variante ancienne : story dans un commentaire XML, guillemets ré-encodés par un autre outil. */
export const legacyEgonSvg = () =>
  '<svg xmlns="http://www.w3.org/2000/svg"><g/><!--<DST>' +
  JSON.stringify(egonStory).replaceAll('"', '&#34;').replaceAll('--', '––') +
  '</DST>--></svg>'

/**
 * Story au format egon 1–3 (`{ domain, dst }`), tel qu'egon 3.x l'écrit encore dans ses .egn.svg :
 * tableau d'éléments suivi des entrées `{ info }` et `{ version }`, dans un commentaire XML.
 */
export const egonV3Story = {
  domain: { name: 'default', actors: { Person: '<svg/>' }, workObjects: { Book: '<svg/>' } },
  dst: [
    ...egonStory.domainStory.businessObjects,
    { info: 'Description de la story' },
    { version: '3.2.1' },
  ],
}

export const egonV3Svg = () =>
  '<?xml version="1.0" encoding="utf-8"?>\n<!-- created with diagram-js / http://bpmn.io -->\n' +
  '<svg xmlns="http://www.w3.org/2000/svg"><g/></svg>\n<!-- <DST>\n' +
  JSON.stringify(egonV3Story, null, 2) +
  '\n </DST> -->'
