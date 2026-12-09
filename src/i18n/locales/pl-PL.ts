import type { LocaleMessages } from '../messages'

import { plural } from '../messages'

// The library's words in Polish (Poland), pl-PL: a chunk of its own, which
// `loadMessages` in ../catalog.ts imports when a page first renders in it.

const messages: LocaleMessages = {
  back: 'Wstecz',
  cancel: 'Anuluj',
  carousel: 'karuzela',
  characterLimit: plural({
    few: (n) => `Maksymalnie ${n} znaki`,
    many: (n) => `Maksymalnie ${n} znaków`,
    one: (n) => `Maksymalnie ${n} znak`,
    other: (n) => `Maksymalnie ${n} znaku`,
  }),
  characterLimitReached: 'Osiągnięto limit znaków',
  codeDigits: plural({ other: (n) => `Wpisz ${n}-cyfrowy kod` }),
  codeSample: 'Przykładowy kod',
  confirm: 'OK',
  copied: 'Skopiowano',
  copy: 'Kopiuj',
  copySelected: 'Zaznaczono do skopiowania',
  countOf: (args) => `${args?.part} z ${args?.count}`,
  doneCount: plural({
    few: (n) => `${n} zrobione`,
    many: (n) => `${n} zrobionych`,
    one: (n) => `${n} zrobiony`,
    other: (n) => `${n} zrobionych`,
  }),
  dragHandle: 'Uchwyt przeciągania',
  earlier: 'Wcześniej',
  enterTime: 'Wpisz godzinę',
  labelSeparator: ':',
  late: plural({
    few: (n) => `${n} spóźnione`,
    many: (n) => `${n} spóźnionych`,
    one: (n) => `${n} spóźniony`,
    other: (n) => `${n} spóźnionych`,
  }),
  loading: 'Ładowanie',
  loadingMore: 'Ładowanie kolejnych',
  moveDown: (args) => `Przenieś ${args?.name} w dół`,
  moveUp: (args) => `Przenieś ${args?.name} w górę`,
  nextSlide: 'Następny slajd',
  noResults: 'Brak wyników',
  now: (args) => `Teraz, ${args?.time}`,
  previousSlide: 'Poprzedni slajd',
  reasonSeparator: ' · ',
  reorderHandle: (args) => `Przeciągnij, aby zmienić kolejność: ${args?.name}`,
  reorderInstructions:
    'Przeciągnij wiersz za uchwyt lub przenieś go strzałkami. Na uchwycie spacja podnosi wiersz, a klawisze strzałek go przesuwają.',
  reorderMoved: (args) => `${args?.name}: teraz ${args?.position}.`,
  reorderMoving: 'przenoszenie',
  reorderPosition: (args) => `${args?.part} z ${args?.count}`,
  reorderStatusKeyboard: (args) =>
    `Przenoszenie: ${args?.name}, teraz ${args?.position}. Naciśnij spację, aby upuścić tutaj, lub Esc, aby anulować.`,
  reorderStatusPointer: (args) =>
    `Przenoszenie: ${args?.name}, teraz ${args?.position}. Puść, aby upuścić tutaj.`,
  reorderUseArrows: (args) =>
    `Aby przenieść ${args?.name}, użyj strzałek w górę i w dół obok.`,
  selectDate: 'Wybierz datę',
  selectTime: 'Wybierz godzinę',
  showPassword: 'Pokaż hasło',
  slide: 'slajd',
  slideLabel: (args) => `${args?.index} z ${args?.count}`,
}

export { messages }
