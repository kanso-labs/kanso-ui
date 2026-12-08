import type { LocaleMessages } from '../messages'

import { plural } from '../messages'

// The library's words in French (France), fr-FR: a chunk of its own, which
// `loadMessages` in ../catalog.ts imports when a page first renders in it.

const messages: LocaleMessages = {
  back: 'Retour',
  cancel: 'Annuler',
  carousel: 'carrousel',
  characterLimit: plural({
    one: (n) => `Jusqu’à ${n} caractère`,
    other: (n) => `Jusqu’à ${n} caractères`,
  }),
  characterLimitReached: 'Limite de caractères atteinte',
  codeDigits: plural({
    one: (n) => `Saisissez le code à ${n} chiffre`,
    other: (n) => `Saisissez le code à ${n} chiffres`,
  }),
  codeSample: 'Exemple de code',
  confirm: 'OK',
  copied: 'Copié',
  copy: 'Copier',
  copySelected: 'Sélectionné pour la copie',
  countOf: (args) => `${args?.part} sur ${args?.count}`,
  doneCount: plural({
    one: (n) => `${n} terminé`,
    other: (n) => `${n} terminés`,
  }),
  dragHandle: 'Poignée de déplacement',
  earlier: 'Plus tôt',
  enterTime: 'Saisir l’heure',
  labelSeparator: '\u202F:',
  late: plural({ other: (n) => `${n} en retard` }),
  loading: 'Chargement',
  loadingMore: 'Chargement de la suite',
  moveDown: (args) => `Descendre ${args?.name}`,
  moveUp: (args) => `Monter ${args?.name}`,
  nextSlide: 'Diapositive suivante',
  noResults: 'Aucun résultat',
  now: (args) => `Maintenant, ${args?.time}`,
  previousSlide: 'Diapositive précédente',
  reasonSeparator: ' · ',
  reorderHandle: (args) => `Faire glisser pour réordonner ${args?.name}`,
  reorderInstructions:
    'Faites glisser une ligne par sa poignée, ou déplacez-la avec les flèches. Sur la poignée, Espace saisit la ligne et les touches fléchées la déplacent.',
  reorderMoved: (args) => `${args?.name} : maintenant ${args?.position}.`,
  reorderMoving: 'en déplacement',
  reorderPosition: (args) => `${args?.part} sur ${args?.count}`,
  reorderStatusKeyboard: (args) =>
    `Déplacement de ${args?.name} : maintenant ${args?.position}. Appuyez sur Espace pour la déposer ici, ou sur Échap pour annuler.`,
  reorderStatusPointer: (args) =>
    `Déplacement de ${args?.name} : maintenant ${args?.position}. Relâchez pour la déposer ici.`,
  reorderUseArrows: (args) =>
    `Pour déplacer ${args?.name}, utilisez les flèches vers le haut et vers le bas à côté.`,
  selectDate: 'Sélectionner une date',
  selectTime: 'Sélectionner l’heure',
  showPassword: 'Afficher le mot de passe',
  slide: 'diapositive',
  slideLabel: (args) => `${args?.index} sur ${args?.count}`,
}

export { messages }
