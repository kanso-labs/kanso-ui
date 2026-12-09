import type { LocaleMessages } from '../messages'

import { plural } from '../messages'

// The library's words in Hebrew (Israel), he-IL: a chunk of its own, which
// `loadMessages` in ../catalog.ts imports when a page first renders in it.

const messages: LocaleMessages = {
  back: 'חזרה',
  cancel: 'ביטול',
  carousel: 'קרוסלה',
  characterLimit: plural({
    one: () => 'עד תו אחד',
    other: (n) => `עד ${n} תווים`,
    two: () => 'עד שני תווים',
  }),
  characterLimitReached: 'הגעת למגבלת התווים',
  codeDigits: plural({ other: (n) => `הזינו את הקוד בן ${n} הספרות` }),
  codeSample: 'דוגמת קוד',
  confirm: 'אישור',
  copied: 'הועתק',
  copy: 'העתק',
  copySelected: 'נבחר להעתקה',
  countOf: (args) => `${args?.part} מתוך ${args?.count}`,
  doneCount: plural({
    one: (n) => `${n} הושלם`,
    other: (n) => `${n} הושלמו`,
  }),
  dragHandle: 'ידית גרירה',
  earlier: 'מוקדם יותר',
  enterTime: 'הזנת שעה',
  labelSeparator: ':',
  late: plural({ other: (n) => `${n} באיחור` }),
  loading: 'טוען',
  loadingMore: 'טוען עוד',
  moveDown: (args) => `העברת ${args?.name} למטה`,
  moveUp: (args) => `העברת ${args?.name} למעלה`,
  nextSlide: 'השקופית הבאה',
  noResults: 'אין תוצאות',
  now: (args) => `עכשיו, ${args?.time}`,
  previousSlide: 'השקופית הקודמת',
  reasonSeparator: ' · ',
  reorderHandle: (args) => `גררו כדי לשנות את הסדר: ${args?.name}`,
  reorderInstructions:
    'גררו שורה מהידית שלה, או הזיזו אותה בחצים. על הידית, מקש הרווח מרים את השורה ומקשי החצים מזיזים אותה.',
  reorderMoved: (args) => `${args?.name}: עכשיו ${args?.position}.`,
  reorderMoving: 'בהזזה',
  reorderPosition: (args) => `${args?.part} מתוך ${args?.count}`,
  reorderStatusKeyboard: (args) =>
    `מזיזים את ${args?.name}: עכשיו ${args?.position}. הקישו רווח כדי להניח כאן, או Esc כדי לבטל.`,
  reorderStatusPointer: (args) =>
    `מזיזים את ${args?.name}: עכשיו ${args?.position}. שחררו כדי להניח כאן.`,
  reorderUseArrows: (args) =>
    `כדי להזיז את ${args?.name}, השתמשו בחצים למעלה ולמטה שלידו.`,
  selectDate: 'בחירת תאריך',
  selectTime: 'בחירת שעה',
  showPassword: 'הצגת הסיסמה',
  slide: 'שקופית',
  slideLabel: (args) => `${args?.index} מתוך ${args?.count}`,
}

export { messages }
