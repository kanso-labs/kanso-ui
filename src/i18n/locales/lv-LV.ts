import type { LocaleMessages } from '../messages'

import { plural } from '../messages'

// The library's words in Latvian (Latvia), lv-LV: a chunk of its own, which
// `loadMessages` in ../catalog.ts imports when a page first renders in it.

const messages: LocaleMessages = {
  back: 'Atpakaļ',
  cancel: 'Atcelt',
  carousel: 'karuselis',
  characterLimit: plural({
    one: (n) => `Līdz ${n} rakstzīmei`,
    other: (n) => `Līdz ${n} rakstzīmēm`,
    zero: (n) => `Līdz ${n} rakstzīmēm`,
  }),
  characterLimitReached: 'Sasniegts rakstzīmju ierobežojums',
  codeDigits: plural({
    one: (n) => `Ievadiet ${n} cipara kodu`,
    other: (n) => `Ievadiet ${n} ciparu kodu`,
  }),
  codeSample: 'Koda paraugs',
  confirm: 'Labi',
  copied: 'Nokopēts',
  copy: 'Kopēt',
  copySelected: 'Atlasīts kopēšanai',
  countOf: (args) => `${args?.part} no ${args?.count}`,
  doneCount: plural({
    one: (n) => `${n} paveikts`,
    other: (n) => `${n} paveikti`,
    zero: (n) => `${n} paveikti`,
  }),
  dragHandle: 'Vilkšanas turis',
  earlier: 'Agrāk',
  enterTime: 'Ievadiet laiku',
  labelSeparator: ':',
  late: plural({ other: (n) => `${n} kavējas` }),
  loading: 'Notiek ielāde',
  loadingMore: 'Notiek papildu ielāde',
  moveDown: (args) => `Pārvietot ${args?.name} uz leju`,
  moveUp: (args) => `Pārvietot ${args?.name} uz augšu`,
  nextSlide: 'Nākamais slaids',
  noResults: 'Nav rezultātu',
  now: (args) => `Tagad, ${args?.time}`,
  previousSlide: 'Iepriekšējais slaids',
  reasonSeparator: ' · ',
  reorderHandle: (args) => `Velciet, lai mainītu secību: ${args?.name}`,
  reorderInstructions:
    'Velciet rindu aiz tās tura vai pārvietojiet to ar bultiņām. Uz tura atstarpes taustiņš paceļ rindu, un bulttaustiņi to pārvieto.',
  reorderMoved: (args) => `${args?.name}: tagad ${args?.position}.`,
  reorderMoving: 'tiek pārvietots',
  reorderPosition: (args) => `${args?.part} no ${args?.count}`,
  reorderStatusKeyboard: (args) =>
    `Tiek pārvietots ${args?.name}: tagad ${args?.position}. Nospiediet atstarpi, lai noliktu šeit, vai Esc, lai atceltu.`,
  reorderStatusPointer: (args) =>
    `Tiek pārvietots ${args?.name}: tagad ${args?.position}. Atlaidiet, lai noliktu šeit.`,
  reorderUseArrows: (args) =>
    `Lai pārvietotu ${args?.name}, izmantojiet blakus esošās bultiņas uz augšu un uz leju.`,
  selectDate: 'Izvēlieties datumu',
  selectTime: 'Izvēlieties laiku',
  showPassword: 'Rādīt paroli',
  slide: 'slaids',
  slideLabel: (args) => `${args?.index} no ${args?.count}`,
}

export { messages }
