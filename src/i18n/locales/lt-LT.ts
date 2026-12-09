import type { LocaleMessages } from '../messages'

import { plural } from '../messages'

// The library's words in Lithuanian (Lithuania), lt-LT: a chunk of its own, which
// `loadMessages` in ../catalog.ts imports when a page first renders in it.

const messages: LocaleMessages = {
  back: 'Atgal',
  cancel: 'Atšaukti',
  carousel: 'karuselė',
  characterLimit: plural({
    few: (n) => `Ne daugiau kaip ${n} simboliai`,
    many: (n) => `Ne daugiau kaip ${n} simbolio`,
    one: (n) => `Ne daugiau kaip ${n} simbolis`,
    other: (n) => `Ne daugiau kaip ${n} simbolių`,
  }),
  characterLimitReached: 'Pasiektas simbolių limitas',
  codeDigits: plural({
    one: (n) => `Įveskite ${n} skaitmens kodą`,
    other: (n) => `Įveskite ${n} skaitmenų kodą`,
  }),
  codeSample: 'Kodo pavyzdys',
  confirm: 'Gerai',
  copied: 'Nukopijuota',
  copy: 'Kopijuoti',
  copySelected: 'Pažymėta kopijuoti',
  countOf: (args) => `${args?.part} iš ${args?.count}`,
  doneCount: plural({
    few: (n) => `${n} atlikti`,
    many: (n) => `${n} atlikto`,
    one: (n) => `${n} atliktas`,
    other: (n) => `${n} atliktų`,
  }),
  dragHandle: 'Vilkimo rankenėlė',
  earlier: 'Anksčiau',
  enterTime: 'Įveskite laiką',
  labelSeparator: ':',
  late: plural({ other: (n) => `${n} vėluoja` }),
  loading: 'Įkeliama',
  loadingMore: 'Įkeliama daugiau',
  moveDown: (args) => `Perkelti ${args?.name} žemyn`,
  moveUp: (args) => `Perkelti ${args?.name} aukštyn`,
  nextSlide: 'Kita skaidrė',
  noResults: 'Rezultatų nėra',
  now: (args) => `Dabar, ${args?.time}`,
  previousSlide: 'Ankstesnė skaidrė',
  reasonSeparator: ' · ',
  reorderHandle: (args) => `Vilkite, kad pakeistumėte tvarką: ${args?.name}`,
  reorderInstructions:
    'Vilkite eilutę už rankenėlės arba perkelkite ją rodyklėmis. Ant rankenėlės tarpo klavišas pakelia eilutę, o rodyklių klavišai ją perkelia.',
  reorderMoved: (args) => `${args?.name}: dabar ${args?.position}.`,
  reorderMoving: 'perkeliama',
  reorderPosition: (args) => `${args?.part} iš ${args?.count}`,
  reorderStatusKeyboard: (args) =>
    `Perkeliama ${args?.name}: dabar ${args?.position}. Paspauskite tarpą, kad paliktumėte čia, arba Esc, kad atšauktumėte.`,
  reorderStatusPointer: (args) =>
    `Perkeliama ${args?.name}: dabar ${args?.position}. Atleiskite, kad paliktumėte čia.`,
  reorderUseArrows: (args) =>
    `Norėdami perkelti ${args?.name}, naudokite šalia esančias rodykles aukštyn ir žemyn.`,
  selectDate: 'Pasirinkite datą',
  selectTime: 'Pasirinkite laiką',
  showPassword: 'Rodyti slaptažodį',
  slide: 'skaidrė',
  slideLabel: (args) => `${args?.index} iš ${args?.count}`,
}

export { messages }
