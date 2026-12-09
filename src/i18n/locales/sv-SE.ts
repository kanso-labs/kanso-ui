import type { LocaleMessages } from '../messages'

import { plural } from '../messages'

// The library's words in Swedish (Sweden), sv-SE: a chunk of its own, which
// `loadMessages` in ../catalog.ts imports when a page first renders in it.

const messages: LocaleMessages = {
  back: 'Tillbaka',
  cancel: 'Avbryt',
  carousel: 'karusell',
  characterLimit: plural({ other: (n) => `Högst ${n} tecken` }),
  characterLimitReached: 'Teckengränsen är nådd',
  codeDigits: plural({ other: (n) => `Ange den ${n}-siffriga koden` }),
  codeSample: 'Kodexempel',
  confirm: 'OK',
  copied: 'Kopierat',
  copy: 'Kopiera',
  copySelected: 'Markerat för kopiering',
  countOf: (args) => `${args?.part} av ${args?.count}`,
  doneCount: plural({
    one: (n) => `${n} klar`,
    other: (n) => `${n} klara`,
  }),
  dragHandle: 'Draghandtag',
  earlier: 'Tidigare',
  enterTime: 'Ange tid',
  labelSeparator: ':',
  late: plural({
    one: (n) => `${n} försenad`,
    other: (n) => `${n} försenade`,
  }),
  loading: 'Läser in',
  loadingMore: 'Läser in fler',
  moveDown: (args) => `Flytta ${args?.name} nedåt`,
  moveUp: (args) => `Flytta ${args?.name} uppåt`,
  nextSlide: 'Nästa bild',
  noResults: 'Inga resultat',
  now: (args) => `Nu, ${args?.time}`,
  previousSlide: 'Föregående bild',
  reasonSeparator: ' · ',
  reorderHandle: (args) => `Dra för att ändra ordningen på ${args?.name}`,
  reorderInstructions:
    'Dra en rad i dess handtag, eller flytta den med pilarna. På handtaget lyfter blanksteg raden och piltangenterna flyttar den.',
  reorderMoved: (args) => `${args?.name}: nu ${args?.position}.`,
  reorderMoving: 'flyttas',
  reorderPosition: (args) => `${args?.part} av ${args?.count}`,
  reorderStatusKeyboard: (args) =>
    `Flyttar ${args?.name}: nu ${args?.position}. Tryck på blanksteg för att lägga den här, eller Esc för att avbryta.`,
  reorderStatusPointer: (args) =>
    `Flyttar ${args?.name}: nu ${args?.position}. Släpp för att lägga den här.`,
  reorderUseArrows: (args) =>
    `Flytta ${args?.name} med pilarna upp och ned bredvid.`,
  selectDate: 'Välj datum',
  selectTime: 'Välj tid',
  showPassword: 'Visa lösenord',
  slide: 'bild',
  slideLabel: (args) => `${args?.index} av ${args?.count}`,
}

export { messages }
