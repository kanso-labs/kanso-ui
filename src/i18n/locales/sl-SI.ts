import type { LocaleMessages } from '../messages'

import { plural } from '../messages'

// The library's words in Slovenian (Slovenia), sl-SI: a chunk of its own, which
// `loadMessages` in ../catalog.ts imports when a page first renders in it.

const messages: LocaleMessages = {
  back: 'Nazaj',
  cancel: 'Prekliči',
  carousel: 'vrtiljak',
  characterLimit: plural({
    few: (n) => `Največ ${n} znaki`,
    one: (n) => `Največ ${n} znak`,
    other: (n) => `Največ ${n} znakov`,
    two: (n) => `Največ ${n} znaka`,
  }),
  characterLimitReached: 'Doseženo je največje število znakov',
  codeDigits: plural({ other: (n) => `Vnesite ${n}-mestno kodo` }),
  codeSample: 'Primer kode',
  confirm: 'V redu',
  copied: 'Kopirano',
  copy: 'Kopiraj',
  copySelected: 'Izbrano za kopiranje',
  countOf: (args) => `${args?.part} od ${args?.count}`,
  doneCount: plural({
    few: (n) => `${n} opravljeni`,
    one: (n) => `${n} opravljen`,
    other: (n) => `${n} opravljenih`,
    two: (n) => `${n} opravljena`,
  }),
  dragHandle: 'Ročica za vlečenje',
  earlier: 'Prej',
  enterTime: 'Vnesite čas',
  labelSeparator: ':',
  late: plural({
    few: (n) => `${n} zamujajo`,
    one: (n) => `${n} zamuja`,
    other: (n) => `${n} zamuja`,
    two: (n) => `${n} zamujata`,
  }),
  loading: 'Nalaganje',
  loadingMore: 'Nalaganje več',
  moveDown: (args) => `Premakni ${args?.name} dol`,
  moveUp: (args) => `Premakni ${args?.name} gor`,
  nextSlide: 'Naslednji diapozitiv',
  noResults: 'Ni rezultatov',
  now: (args) => `Zdaj, ${args?.time}`,
  previousSlide: 'Prejšnji diapozitiv',
  reasonSeparator: ' · ',
  reorderHandle: (args) =>
    `Povlecite za spremembo vrstnega reda: ${args?.name}`,
  reorderInstructions:
    'Povlecite vrstico za ročico ali jo premaknite s puščicama. Na ročici preslednica dvigne vrstico, smerne tipke pa jo premikajo.',
  reorderMoved: (args) => `${args?.name}: zdaj ${args?.position}.`,
  reorderMoving: 'se premika',
  reorderPosition: (args) => `${args?.part} od ${args?.count}`,
  reorderStatusKeyboard: (args) =>
    `Premika se ${args?.name}: zdaj ${args?.position}. Pritisnite preslednico, da ga odložite sem, ali Esc za preklic.`,
  reorderStatusPointer: (args) =>
    `Premika se ${args?.name}: zdaj ${args?.position}. Spustite, da ga odložite sem.`,
  reorderUseArrows: (args) =>
    `Če želite premakniti ${args?.name}, uporabite puščici gor in dol ob njem.`,
  selectDate: 'Izberite datum',
  selectTime: 'Izberite čas',
  showPassword: 'Pokaži geslo',
  slide: 'diapozitiv',
  slideLabel: (args) => `${args?.index} od ${args?.count}`,
}

export { messages }
