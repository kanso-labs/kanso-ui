import type { LocaleMessages } from '../messages'

import { plural } from '../messages'

// The library's words in Greek (Greece), el-GR: a chunk of its own, which
// `loadMessages` in ../catalog.ts imports when a page first renders in it.

const messages: LocaleMessages = {
  back: 'Πίσω',
  cancel: 'Ακύρωση',
  carousel: 'καρουζέλ',
  characterLimit: plural({
    one: (n) => `Έως ${n} χαρακτήρας`,
    other: (n) => `Έως ${n} χαρακτήρες`,
  }),
  characterLimitReached: 'Συμπληρώθηκε το όριο χαρακτήρων',
  codeDigits: plural({
    one: (n) => `Εισαγάγετε τον κωδικό ${n} ψηφίου`,
    other: (n) => `Εισαγάγετε τον κωδικό ${n} ψηφίων`,
  }),
  codeSample: 'Δείγμα κώδικα',
  confirm: 'OK',
  copied: 'Αντιγράφηκε',
  copy: 'Αντιγραφή',
  copySelected: 'Επιλέχθηκε για αντιγραφή',
  countOf: (args) => `${args?.part} από ${args?.count}`,
  doneCount: plural({
    one: (n) => `${n} ολοκληρωμένο`,
    other: (n) => `${n} ολοκληρωμένα`,
  }),
  dragHandle: 'Λαβή μεταφοράς',
  earlier: 'Νωρίτερα',
  enterTime: 'Εισαγωγή ώρας',
  labelSeparator: ':',
  late: plural({
    one: (n) => `${n} καθυστερημένο`,
    other: (n) => `${n} καθυστερημένα`,
  }),
  loading: 'Φόρτωση',
  loadingMore: 'Φόρτωση περισσότερων',
  moveDown: (args) => `Μετακίνηση του ${args?.name} κάτω`,
  moveUp: (args) => `Μετακίνηση του ${args?.name} πάνω`,
  nextSlide: 'Επόμενη διαφάνεια',
  noResults: 'Δεν υπάρχουν αποτελέσματα',
  now: (args) => `Τώρα, ${args?.time}`,
  previousSlide: 'Προηγούμενη διαφάνεια',
  reasonSeparator: ' · ',
  reorderHandle: (args) => `Σύρετε για αναδιάταξη: ${args?.name}`,
  reorderInstructions:
    'Σύρετε μια γραμμή από τη λαβή της ή μετακινήστε τη με τα βέλη. Στη λαβή, το πλήκτρο διαστήματος σηκώνει τη γραμμή και τα βελάκια τη μετακινούν.',
  reorderMoved: (args) => `${args?.name}: τώρα ${args?.position}.`,
  reorderMoving: 'μετακινείται',
  reorderPosition: (args) => `${args?.part} από ${args?.count}`,
  reorderStatusKeyboard: (args) =>
    `Μετακίνηση του ${args?.name}: τώρα ${args?.position}. Πατήστε διάστημα για να τοποθετηθεί εδώ ή Esc για ακύρωση.`,
  reorderStatusPointer: (args) =>
    `Μετακίνηση του ${args?.name}: τώρα ${args?.position}. Αφήστε το για να τοποθετηθεί εδώ.`,
  reorderUseArrows: (args) =>
    `Για να μετακινήσετε το ${args?.name}, χρησιμοποιήστε τα βέλη πάνω και κάτω δίπλα του.`,
  selectDate: 'Επιλογή ημερομηνίας',
  selectTime: 'Επιλογή ώρας',
  showPassword: 'Εμφάνιση κωδικού πρόσβασης',
  slide: 'διαφάνεια',
  slideLabel: (args) => `${args?.index} από ${args?.count}`,
}

export { messages }
