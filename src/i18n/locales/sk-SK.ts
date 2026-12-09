import type { LocaleMessages } from '../messages'

import { plural } from '../messages'

// The library's words in Slovak (Slovakia), sk-SK: a chunk of its own, which
// `loadMessages` in ../catalog.ts imports when a page first renders in it.

const messages: LocaleMessages = {
  back: 'Späť',
  cancel: 'Zrušiť',
  carousel: 'karusel',
  characterLimit: plural({
    few: (n) => `Najviac ${n} znaky`,
    many: (n) => `Najviac ${n} znaku`,
    one: (n) => `Najviac ${n} znak`,
    other: (n) => `Najviac ${n} znakov`,
  }),
  characterLimitReached: 'Dosiahnutý limit znakov',
  codeDigits: plural({ other: (n) => `Zadajte ${n}-miestny kód` }),
  codeSample: 'Ukážka kódu',
  confirm: 'OK',
  copied: 'Skopírované',
  copy: 'Kopírovať',
  copySelected: 'Vybraté na kopírovanie',
  countOf: (args) => `${args?.part} z ${args?.count}`,
  doneCount: plural({
    few: (n) => `${n} hotové`,
    many: (n) => `${n} hotových`,
    one: (n) => `${n} hotový`,
    other: (n) => `${n} hotových`,
  }),
  dragHandle: 'Úchyt na presunutie',
  earlier: 'Skôr',
  enterTime: 'Zadajte čas',
  labelSeparator: ':',
  late: plural({
    few: (n) => `${n} oneskorené`,
    many: (n) => `${n} oneskorených`,
    one: (n) => `${n} oneskorený`,
    other: (n) => `${n} oneskorených`,
  }),
  loading: 'Načítava sa',
  loadingMore: 'Načítavajú sa ďalšie',
  moveDown: (args) => `Posunúť ${args?.name} nadol`,
  moveUp: (args) => `Posunúť ${args?.name} nahor`,
  nextSlide: 'Nasledujúca snímka',
  noResults: 'Žiadne výsledky',
  now: (args) => `Teraz, ${args?.time}`,
  previousSlide: 'Predchádzajúca snímka',
  reasonSeparator: ' · ',
  reorderHandle: (args) => `Presunutím zmeníte poradie: ${args?.name}`,
  reorderInstructions:
    'Potiahnite riadok za úchyt alebo ho posuňte šípkami. Na úchyte medzerník riadok zdvihne a klávesy so šípkami ho posúvajú.',
  reorderMoved: (args) => `${args?.name}: teraz ${args?.position}.`,
  reorderMoving: 'presúva sa',
  reorderPosition: (args) => `${args?.part} z ${args?.count}`,
  reorderStatusKeyboard: (args) =>
    `Presúva sa ${args?.name}: teraz ${args?.position}. Stlačte medzerník na umiestnenie sem alebo Esc na zrušenie.`,
  reorderStatusPointer: (args) =>
    `Presúva sa ${args?.name}: teraz ${args?.position}. Pustite, ak ho chcete umiestniť sem.`,
  reorderUseArrows: (args) =>
    `Ak chcete presunúť ${args?.name}, použite šípky nahor a nadol vedľa.`,
  selectDate: 'Vyberte dátum',
  selectTime: 'Vyberte čas',
  showPassword: 'Zobraziť heslo',
  slide: 'snímka',
  slideLabel: (args) => `${args?.index} z ${args?.count}`,
}

export { messages }
