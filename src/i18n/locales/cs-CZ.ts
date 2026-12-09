import type { LocaleMessages } from '../messages'

import { plural } from '../messages'

// The library's words in Czech (Czechia), cs-CZ: a chunk of its own, which
// `loadMessages` in ../catalog.ts imports when a page first renders in it.

const messages: LocaleMessages = {
  back: 'Zpět',
  cancel: 'Zrušit',
  carousel: 'karusel',
  characterLimit: plural({
    few: (n) => `Nejvýše ${n} znaky`,
    many: (n) => `Nejvýše ${n} znaku`,
    one: (n) => `Nejvýše ${n} znak`,
    other: (n) => `Nejvýše ${n} znaků`,
  }),
  characterLimitReached: 'Dosažen limit znaků',
  codeDigits: plural({ other: (n) => `Zadejte ${n}místný kód` }),
  codeSample: 'Ukázka kódu',
  confirm: 'OK',
  copied: 'Zkopírováno',
  copy: 'Kopírovat',
  copySelected: 'Vybráno ke zkopírování',
  countOf: (args) => `${args?.part} z ${args?.count}`,
  doneCount: plural({
    few: (n) => `${n} hotové`,
    many: (n) => `${n} hotových`,
    one: (n) => `${n} hotový`,
    other: (n) => `${n} hotových`,
  }),
  dragHandle: 'Úchyt pro přetažení',
  earlier: 'Dříve',
  enterTime: 'Zadejte čas',
  labelSeparator: ':',
  late: plural({
    few: (n) => `${n} zpožděné`,
    many: (n) => `${n} zpožděných`,
    one: (n) => `${n} zpožděný`,
    other: (n) => `${n} zpožděných`,
  }),
  loading: 'Načítání',
  loadingMore: 'Načítání dalších',
  moveDown: (args) => `Posunout ${args?.name} dolů`,
  moveUp: (args) => `Posunout ${args?.name} nahoru`,
  nextSlide: 'Další snímek',
  noResults: 'Žádné výsledky',
  now: (args) => `Teď, ${args?.time}`,
  previousSlide: 'Předchozí snímek',
  reasonSeparator: ' · ',
  reorderHandle: (args) => `Přetažením změníte pořadí: ${args?.name}`,
  reorderInstructions:
    'Přetáhněte řádek za úchyt nebo ho posuňte šipkami. Na úchytu mezerník řádek zvedne a klávesy se šipkami ho posouvají.',
  reorderMoved: (args) => `${args?.name}: nyní ${args?.position}.`,
  reorderMoving: 'přesouvá se',
  reorderPosition: (args) => `${args?.part} z ${args?.count}`,
  reorderStatusKeyboard: (args) =>
    `Přesouvá se ${args?.name}: nyní ${args?.position}. Stiskněte mezerník pro umístění sem, nebo Esc pro zrušení.`,
  reorderStatusPointer: (args) =>
    `Přesouvá se ${args?.name}: nyní ${args?.position}. Pusťte, chcete-li ho umístit sem.`,
  reorderUseArrows: (args) =>
    `Chcete-li přesunout ${args?.name}, použijte šipky nahoru a dolů vedle něj.`,
  selectDate: 'Vyberte datum',
  selectTime: 'Vyberte čas',
  showPassword: 'Zobrazit heslo',
  slide: 'snímek',
  slideLabel: (args) => `${args?.index} z ${args?.count}`,
}

export { messages }
