import type { LocaleMessages } from '../messages'

import { plural } from '../messages'

// The library's words in Arabic (United Arab Emirates), ar-AE: a chunk of its own, which
// `loadMessages` in ../catalog.ts imports when a page first renders in it.

const messages: LocaleMessages = {
  back: 'رجوع',
  cancel: 'إلغاء',
  carousel: 'عرض دوّار',
  characterLimit: plural({
    few: (n) => `حتى ${n} أحرف`,
    many: (n) => `حتى ${n} حرفًا`,
    one: () => 'حتى حرف واحد',
    other: (n) => `حتى ${n} حرف`,
    two: () => 'حتى حرفين',
    zero: (n) => `حتى ${n} حرف`,
  }),
  characterLimitReached: 'تم بلوغ الحد الأقصى للأحرف',
  codeDigits: plural({
    few: (n) => `أدخل الرمز المكوّن من ${n} أرقام`,
    many: (n) => `أدخل الرمز المكوّن من ${n} رقمًا`,
    one: () => 'أدخل الرمز المكوّن من رقم واحد',
    other: (n) => `أدخل الرمز المكوّن من ${n} رقم`,
    two: () => 'أدخل الرمز المكوّن من رقمين',
  }),
  codeSample: 'نموذج تعليمات برمجية',
  confirm: 'موافق',
  copied: 'تم النسخ',
  copy: 'نسخ',
  copySelected: 'محدد للنسخ',
  countOf: (args) => `${args?.part} من ${args?.count}`,
  // "Done: n" as an impersonal passive, تم إنجاز, which takes no
  // agreement, so no plural form can fall into another gender than the
  // rest; the one and two forms spell the number out, in the masculine
  // that an implied عنصر, "item", takes.
  doneCount: plural({
    few: (n) => `تم إنجاز ${n}`,
    many: (n) => `تم إنجاز ${n}`,
    one: () => 'تم إنجاز واحد',
    other: (n) => `تم إنجاز ${n}`,
    two: () => 'تم إنجاز اثنين',
    zero: (n) => `تم إنجاز ${n}`,
  }),
  dragHandle: 'مقبض السحب',
  earlier: 'سابقًا',
  enterTime: 'أدخل الوقت',
  labelSeparator: ':',
  late: plural({
    few: (n) => `${n} متأخرة`,
    many: (n) => `${n} متأخرًا`,
    one: () => 'متأخر واحد',
    other: (n) => `${n} متأخر`,
    two: () => 'متأخران',
    zero: (n) => `${n} متأخر`,
  }),
  loading: 'جارٍ التحميل',
  loadingMore: 'جارٍ تحميل المزيد',
  moveDown: (args) => `نقل ${args?.name} لأسفل`,
  moveUp: (args) => `نقل ${args?.name} لأعلى`,
  nextSlide: 'الشريحة التالية',
  noResults: 'لا توجد نتائج',
  now: (args) => `الآن، ${args?.time}`,
  previousSlide: 'الشريحة السابقة',
  reasonSeparator: ' · ',
  reorderHandle: (args) => `اسحب لإعادة ترتيب ${args?.name}`,
  reorderInstructions:
    'اسحب صفًا من مقبضه، أو انقله بالأسهم. على المقبض، تلتقط المسافة الصف وتنقله مفاتيح الأسهم.',
  reorderMoved: (args) => `${args?.name}: الآن ${args?.position}.`,
  reorderMoving: 'قيد النقل',
  reorderPosition: (args) => `${args?.part} من ${args?.count}`,
  reorderStatusKeyboard: (args) =>
    `نقل ${args?.name}: الآن ${args?.position}. اضغط المسافة لوضعه هنا، أو Esc للإلغاء.`,
  reorderStatusPointer: (args) =>
    `نقل ${args?.name}: الآن ${args?.position}. أفلِت لوضعه هنا.`,
  reorderUseArrows: (args) =>
    `لنقل ${args?.name}، استخدم سهمَي الأعلى والأسفل بجانبه.`,
  selectDate: 'اختر التاريخ',
  selectTime: 'اختر الوقت',
  showPassword: 'إظهار كلمة المرور',
  slide: 'شريحة',
  slideLabel: (args) => `${args?.index} من ${args?.count}`,
}

export { messages }
