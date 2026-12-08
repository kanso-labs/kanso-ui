import type { LocaleMessages } from '../messages'

import { plural } from '../messages'

// The library's words in German (Germany), de-DE: a chunk of its own, which
// `loadMessages` in ../catalog.ts imports when a page first renders in it.

const messages: LocaleMessages = {
  back: 'Zurück',
  cancel: 'Abbrechen',
  carousel: 'Karussell',
  characterLimit: plural({ other: (n) => `Bis zu ${n} Zeichen` }),
  characterLimitReached: 'Zeichenlimit erreicht',
  codeDigits: plural({ other: (n) => `Gib den ${n}-stelligen Code ein` }),
  codeSample: 'Codebeispiel',
  confirm: 'OK',
  copied: 'Kopiert',
  copy: 'Kopieren',
  copySelected: 'Zum Kopieren markiert',
  countOf: (args) => `${args?.part} von ${args?.count}`,
  doneCount: plural({ other: (n) => `${n} erledigt` }),
  dragHandle: 'Ziehpunkt',
  earlier: 'Früher',
  enterTime: 'Uhrzeit eingeben',
  labelSeparator: ':',
  late: plural({ other: (n) => `${n} verspätet` }),
  loading: 'Wird geladen',
  loadingMore: 'Weitere werden geladen',
  moveDown: (args) => `${args?.name} nach unten verschieben`,
  moveUp: (args) => `${args?.name} nach oben verschieben`,
  nextSlide: 'Nächste Folie',
  noResults: 'Keine Ergebnisse',
  now: (args) => `Jetzt, ${args?.time}`,
  previousSlide: 'Vorherige Folie',
  reasonSeparator: ' · ',
  reorderHandle: (args) => `Ziehen, um ${args?.name} zu verschieben`,
  reorderInstructions:
    'Ziehe eine Zeile an ihrem Ziehpunkt oder verschiebe sie mit den Pfeilen. Auf dem Ziehpunkt hebt die Leertaste eine Zeile an, und die Pfeiltasten verschieben sie.',
  reorderMoved: (args) => `${args?.name}: jetzt ${args?.position}.`,
  reorderMoving: 'wird verschoben',
  reorderPosition: (args) => `${args?.part} von ${args?.count}`,
  reorderStatusKeyboard: (args) =>
    `${args?.name} wird verschoben: jetzt ${args?.position}. Leertaste drücken, um es hier abzulegen, oder Esc zum Abbrechen.`,
  reorderStatusPointer: (args) =>
    `${args?.name} wird verschoben: jetzt ${args?.position}. Loslassen, um es hier abzulegen.`,
  reorderUseArrows: (args) =>
    `Um ${args?.name} zu verschieben, nutze die Pfeile nach oben und unten daneben.`,
  selectDate: 'Datum auswählen',
  selectTime: 'Uhrzeit auswählen',
  showPassword: 'Passwort anzeigen',
  slide: 'Folie',
  slideLabel: (args) => `${args?.index} von ${args?.count}`,
}

export { messages }
