import type { LocaleMessages } from '../messages'

import { plural } from '../messages'

// The library's words in Norwegian Bokmål (Norway), nb-NO: a chunk of its own, which
// `loadMessages` in ../catalog.ts imports when a page first renders in it.

const messages: LocaleMessages = {
  back: 'Tilbake',
  cancel: 'Avbryt',
  carousel: 'karusell',
  characterLimit: plural({ other: (n) => `Opptil ${n} tegn` }),
  characterLimitReached: 'Tegngrensen er nådd',
  codeDigits: plural({ other: (n) => `Skriv inn den ${n}-sifrede koden` }),
  codeSample: 'Kodeeksempel',
  confirm: 'OK',
  copied: 'Kopiert',
  copy: 'Kopier',
  copySelected: 'Merket for kopiering',
  countOf: (args) => `${args?.part} av ${args?.count}`,
  doneCount: plural({ other: (n) => `${n} fullført` }),
  dragHandle: 'Drahåndtak',
  earlier: 'Tidligere',
  enterTime: 'Angi klokkeslett',
  labelSeparator: ':',
  late: plural({ other: (n) => `${n} forsinket` }),
  loading: 'Laster inn',
  loadingMore: 'Laster inn flere',
  moveDown: (args) => `Flytt ${args?.name} ned`,
  moveUp: (args) => `Flytt ${args?.name} opp`,
  nextSlide: 'Neste lysbilde',
  noResults: 'Ingen resultater',
  now: (args) => `Nå, ${args?.time}`,
  previousSlide: 'Forrige lysbilde',
  reasonSeparator: ' · ',
  reorderHandle: (args) => `Dra for å endre rekkefølgen på ${args?.name}`,
  reorderInstructions:
    'Dra en rad i håndtaket, eller flytt den med pilene. På håndtaket løfter mellomrom raden, og piltastene flytter den.',
  reorderMoved: (args) => `${args?.name}: nå ${args?.position}.`,
  reorderMoving: 'flyttes',
  reorderPosition: (args) => `${args?.part} av ${args?.count}`,
  reorderStatusKeyboard: (args) =>
    `Flytter ${args?.name}: nå ${args?.position}. Trykk mellomrom for å legge den her, eller Esc for å avbryte.`,
  reorderStatusPointer: (args) =>
    `Flytter ${args?.name}: nå ${args?.position}. Slipp for å legge den her.`,
  reorderUseArrows: (args) =>
    `Bruk pilene opp og ned ved siden av ${args?.name} for å flytte den.`,
  selectDate: 'Velg dato',
  selectTime: 'Velg klokkeslett',
  showPassword: 'Vis passord',
  slide: 'lysbilde',
  slideLabel: (args) => `${args?.index} av ${args?.count}`,
}

export { messages }
