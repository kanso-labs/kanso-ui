import type { LocaleMessages } from '../messages'

import { plural } from '../messages'

// The library's words in American English, en-US. Unlike every other locale's
// they are built in rather than a chunk of their own: they are what any locale
// without a module of its own falls back to, so a page in English, or in such
// a locale, never waits for its words. See ../catalog.ts.

const messages: LocaleMessages = {
  back: 'Back',
  cancel: 'Cancel',
  carousel: 'carousel',
  characterLimit: plural({
    one: (n) => `Up to ${n} character`,
    other: (n) => `Up to ${n} characters`,
  }),
  characterLimitReached: 'Character limit reached',
  codeDigits: plural({ other: (n) => `Enter the ${n}-digit code` }),
  codeSample: 'Code sample',
  confirm: 'OK',
  copied: 'Copied',
  copy: 'Copy',
  copySelected: 'Selected to copy',
  countOf: (args) => `${args?.part} of ${args?.count}`,
  doneCount: plural({ other: (n) => `${n} done` }),
  dragHandle: 'Drag handle',
  earlier: 'Earlier',
  enterTime: 'Enter time',
  labelSeparator: ':',
  late: plural({ other: (n) => `${n} late` }),
  loading: 'Loading',
  loadingMore: 'Loading more',
  moveDown: (args) => `Move ${args?.name} down`,
  moveUp: (args) => `Move ${args?.name} up`,
  nextSlide: 'Next slide',
  noResults: 'No results',
  now: (args) => `Now, ${args?.time}`,
  previousSlide: 'Previous slide',
  reasonSeparator: ' · ',
  reorderHandle: (args) => `Drag to reorder ${args?.name}`,
  reorderInstructions:
    'Drag a row by its handle, or move it with the arrows. On the handle, Space picks a row up and the arrow keys move it.',
  reorderMoved: (args) => `${args?.name}: now ${args?.position}.`,
  reorderMoving: 'moving',
  reorderPosition: (args) => `${args?.part} of ${args?.count}`,
  reorderStatusKeyboard: (args) =>
    `Moving ${args?.name}: now ${args?.position}. Press Space to drop it here, or Escape to cancel.`,
  reorderStatusPointer: (args) =>
    `Moving ${args?.name}: now ${args?.position}. Let go to drop it here.`,
  reorderUseArrows: (args) =>
    `To move ${args?.name}, use the up and down arrows beside it.`,
  selectDate: 'Select date',
  selectTime: 'Select time',
  showPassword: 'Show password',
  slide: 'slide',
  slideLabel: (args) => `${args?.index} of ${args?.count}`,
}

export { messages }
