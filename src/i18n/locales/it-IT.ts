import type { LocaleMessages } from '../messages'

import { plural } from '../messages'

// The library's words in Italian (Italy), it-IT: a chunk of its own, which
// `loadMessages` in ../catalog.ts imports when a page first renders in it.

const messages: LocaleMessages = {
  back: 'Indietro',
  cancel: 'Annulla',
  carousel: 'carosello',
  characterLimit: plural({
    one: (n) => `Fino a ${n} carattere`,
    other: (n) => `Fino a ${n} caratteri`,
  }),
  characterLimitReached: 'Limite di caratteri raggiunto',
  codeDigits: plural({
    one: (n) => `Inserisci il codice di ${n} cifra`,
    other: (n) => `Inserisci il codice di ${n} cifre`,
  }),
  codeSample: 'Esempio di codice',
  confirm: 'OK',
  copied: 'Copiato',
  copy: 'Copia',
  copySelected: 'Selezionato per la copia',
  countOf: (args) => `${args?.part} di ${args?.count}`,
  doneCount: plural({
    one: (n) => `${n} fatto`,
    other: (n) => `${n} fatti`,
  }),
  dragHandle: 'Maniglia di trascinamento',
  earlier: 'Prima',
  enterTime: 'Inserisci l’ora',
  labelSeparator: ':',
  late: plural({ other: (n) => `${n} in ritardo` }),
  loading: 'Caricamento',
  loadingMore: 'Caricamento di altri elementi',
  moveDown: (args) => `Sposta ${args?.name} giù`,
  moveUp: (args) => `Sposta ${args?.name} su`,
  nextSlide: 'Diapositiva successiva',
  noResults: 'Nessun risultato',
  now: (args) => `Ora, ${args?.time}`,
  previousSlide: 'Diapositiva precedente',
  reasonSeparator: ' · ',
  reorderHandle: (args) => `Trascina per riordinare ${args?.name}`,
  reorderInstructions:
    'Trascina una riga dalla maniglia, o spostala con le frecce. Sulla maniglia, la barra spaziatrice solleva la riga e i tasti freccia la spostano.',
  reorderMoved: (args) => `${args?.name}: ora ${args?.position}.`,
  reorderMoving: 'in spostamento',
  reorderPosition: (args) => `${args?.part} di ${args?.count}`,
  reorderStatusKeyboard: (args) =>
    `Spostamento di ${args?.name}: ora ${args?.position}. Premi la barra spaziatrice per lasciarlo qui, o Esc per annullare.`,
  reorderStatusPointer: (args) =>
    `Spostamento di ${args?.name}: ora ${args?.position}. Rilascia per lasciarlo qui.`,
  reorderUseArrows: (args) =>
    `Per spostare ${args?.name}, usa le frecce su e giù accanto.`,
  selectDate: 'Seleziona la data',
  selectTime: 'Seleziona l’ora',
  showPassword: 'Mostra password',
  slide: 'diapositiva',
  slideLabel: (args) => `${args?.index} di ${args?.count}`,
}

export { messages }
