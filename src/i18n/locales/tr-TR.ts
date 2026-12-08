import type { LocaleMessages } from '../messages'

import { outOf, plural } from '../messages'

// The library's words in Turkish (Türkiye), tr-TR: a chunk of its own, which
// `loadMessages` in ../catalog.ts imports when a page first renders in it.

const TURKISH_OUT_OF = outOf(
  ['birde', 'ikide', 'üçte', 'dörtte', 'beşte', 'altıda', 'yedide', 'sekizde'],
  (part, of) => `${of} ${part}`,
)

const messages: LocaleMessages = {
  back: 'Geri',
  cancel: 'İptal',
  carousel: 'karusel',
  characterLimit: plural({ other: (n) => `En fazla ${n} karakter` }),
  characterLimitReached: 'Karakter sınırına ulaşıldı',
  codeDigits: plural({ other: (n) => `${n} haneli kodu girin` }),
  codeSample: 'Kod örneği',
  confirm: 'Tamam',
  copied: 'Kopyalandı',
  copy: 'Kopyala',
  copySelected: 'Kopyalamak için seçildi',
  countOf: TURKISH_OUT_OF,
  doneCount: plural({ other: (n) => `${n} tamamlandı` }),
  dragHandle: 'Sürükleme tutamacı',
  earlier: 'Daha önce',
  enterTime: 'Saati girin',
  labelSeparator: ':',
  late: plural({ other: (n) => `${n} gecikmiş` }),
  loading: 'Yükleniyor',
  loadingMore: 'Daha fazlası yükleniyor',
  moveDown: (args) => `${args?.name} öğesini aşağı taşı`,
  moveUp: (args) => `${args?.name} öğesini yukarı taşı`,
  nextSlide: 'Sonraki slayt',
  noResults: 'Sonuç yok',
  now: (args) => `Şimdi, ${args?.time}`,
  previousSlide: 'Önceki slayt',
  reasonSeparator: ' · ',
  reorderHandle: (args) => `Yeniden sıralamak için sürükleyin: ${args?.name}`,
  reorderInstructions:
    'Bir satırı tutamacından sürükleyin veya oklarla taşıyın. Tutamaçta Boşluk tuşu satırı kaldırır, ok tuşları onu taşır.',
  reorderMoved: (args) => `${args?.name}: şimdi ${args?.position}.`,
  reorderMoving: 'taşınıyor',
  reorderPosition: TURKISH_OUT_OF,
  reorderStatusKeyboard: (args) =>
    `${args?.name} taşınıyor: şimdi ${args?.position}. Buraya bırakmak için Boşluk tuşuna, iptal etmek için Esc tuşuna basın.`,
  reorderStatusPointer: (args) =>
    `${args?.name} taşınıyor: şimdi ${args?.position}. Buraya bırakmak için bırakın.`,
  reorderUseArrows: (args) =>
    `${args?.name} öğesini taşımak için yanındaki yukarı ve aşağı oklarını kullanın.`,
  selectDate: 'Tarihi seçin',
  selectTime: 'Saati seçin',
  showPassword: 'Şifreyi göster',
  slide: 'slayt',
  slideLabel: (args) => `${args?.index}/${args?.count}`,
}

export { messages }
