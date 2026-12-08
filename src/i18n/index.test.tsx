import type { ReactElement } from 'react'

import { act, render } from '@testing-library/react'
import { I18nProvider } from 'react-aria-components'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { messagesFor } from '.'
import Button from '../components/button'
import CopyField from '../components/copy-field'
import IconButton from '../components/icon-button'
import List from '../components/list'
import ListBox from '../components/list-box'
import TextField from '../components/text-field'
import { MESSAGES } from './messages'

// The locales React Aria ships its own tables in, as it names them. The
// library's table carries one entry for each, so a page React Aria localises
// is not left with the library's words in English beside its own.
const REACT_ARIA_LOCALES = [
  'ar-AE',
  'bg-BG',
  'cs-CZ',
  'da-DK',
  'de-DE',
  'el-GR',
  'en-US',
  'es-ES',
  'et-EE',
  'fi-FI',
  'fr-FR',
  'he-IL',
  'hr-HR',
  'hu-HU',
  'it-IT',
  'ja-JP',
  'ko-KR',
  'lt-LT',
  'lv-LV',
  'nb-NO',
  'nl-NL',
  'pl-PL',
  'pt-BR',
  'pt-PT',
  'ro-RO',
  'ru-RU',
  'sk-SK',
  'sl-SI',
  'sr-SP',
  'sv-SE',
  'tr-TR',
  'uk-UA',
  'zh-CN',
  'zh-TW',
]

// Counts that between them land on every plural rule the table's locales
// have: zero, one and two, a few, many, the rest, and a fraction.
const COUNTS = [0, 1, 2, 3, 5, 11, 21, 22, 100, 1.5, 1_000_000]

function inFrench(element: ReactElement) {
  return render(<I18nProvider locale="fr-FR">{element}</I18nProvider>)
}

// The entries a language writes exactly as English does, because the word it
// uses is the English one: Brazilian Portuguese calls a slide a "slide", and
// most languages confirm a time picker with "OK".
// Anything else equal to English is a message nobody translated.
const SAME_AS_ENGLISH = new Set([
  'bg-BG confirm',
  'cs-CZ confirm',
  'da-DK confirm',
  'de-DE confirm',
  'el-GR confirm',
  'et-EE confirm',
  'fi-FI confirm',
  'fr-FR confirm',
  'hu-HU confirm',
  'it-IT confirm',
  'ja-JP confirm',
  'nb-NO confirm',
  'nl-NL confirm',
  'pl-PL confirm',
  'pt-BR confirm',
  'pt-BR slide',
  'pt-PT confirm',
  'ro-RO confirm',
  'sk-SK confirm',
  'sv-SE confirm',
])

describe("the library's own words", () => {
  describe('the table', () => {
    it('has an entry for every locale React Aria ships', () => {
      expect(new Set(Object.keys(MESSAGES))).toEqual(
        new Set(REACT_ARIA_LOCALES),
      )
    })

    // English left in place of a translation would read as a message that
    // was never written, so each entry has to say something else.
    it.each(REACT_ARIA_LOCALES.filter((locale) => locale !== 'en-US'))(
      'writes every message in its own words, in %s',
      (locale) => {
        const english = messagesFor('en-US')
        const messages = messagesFor(locale)

        for (const key of [
          'back',
          'cancel',
          'carousel',
          'characterLimitReached',
          'confirm',
          'copied',
          'copy',
          'copySelected',
          'dragHandle',
          'earlier',
          'enterTime',
          'loading',
          'loadingMore',
          'nextSlide',
          'noResults',
          'previousSlide',
          'reorderInstructions',
          'reorderMoving',
          'selectDate',
          'selectTime',
          'slide',
        ] as const) {
          expect(messages[key]).not.toBe('')
          expect(
            SAME_AS_ENGLISH.has(`${locale} ${key}`) ||
              messages[key] !== english[key],
          ).toBe(true)
        }
        for (const key of [
          'moveDown',
          'moveUp',
          'reorderHandle',
          'reorderUseArrows',
        ] as const) {
          const words = messages[key]('Name')
          expect(words).toContain('Name')
          expect(words).not.toBe(english[key]('Name'))
        }
        for (const key of [
          'reorderMoved',
          'reorderStatusKeyboard',
          'reorderStatusPointer',
        ] as const) {
          const words = messages[key]('Name', 'Position')
          expect(words).toContain('Name')
          expect(words).toContain('Position')
          expect(words).not.toContain('undefined')
          expect(words).not.toBe(english[key]('Name', 'Position'))
        }
        expect(messages.slideLabel(2, 6)).not.toContain('undefined')
        expect(messages.slideLabel(2, 6)).not.toBe(english.slideLabel(2, 6))
        for (const count of COUNTS) {
          const limit = messages.characterLimit(count)
          expect(limit).not.toBe('')
          expect(limit).not.toContain('undefined')
          expect(limit).not.toBe(english.characterLimit(count))
          const late = messages.late(count)
          expect(late).not.toBe('')
          expect(late).not.toContain('undefined')
          expect(late).not.toBe(english.late(count))
          const done = messages.doneCount(count)
          expect(done).not.toBe('')
          expect(done).not.toContain('undefined')
          expect(done).not.toBe(english.doneCount(count))
        }
        // A meter's count in words in every locale, never the figures a
        // screen reader reads as a fraction or a date, for every count of
        // segments a meter draws.
        for (let whole = 1; whole <= 8; whole++) {
          const count = messages.countOf(1, whole)
          expect(count).not.toContain('undefined')
          expect(count).not.toContain('/')
          const place = messages.reorderPosition(1, whole)
          expect(place).not.toContain('undefined')
          expect(place).not.toContain('/')
          expect(place).not.toBe(english.reorderPosition(1, whole))
        }
        expect(messages.now('14:15')).toContain('14:15')
        expect(messages.now('14:15')).not.toBe(english.now('14:15'))
      },
    )

    it('falls back from a region to its language, and then to English', () => {
      expect(messagesFor('fr-CA').copy).toBe('Copier')
      expect(messagesFor('xx-XX').copy).toBe('Copy')
    })

    it('writes the limit in the count it is given', () => {
      expect(messagesFor('en-US').characterLimit(1)).toBe('Up to 1 character')
      expect(messagesFor('en-US').characterLimit(1200)).toBe(
        'Up to 1,200 characters',
      )
      expect(messagesFor('ru-RU').characterLimit(3)).toBe('Не более 3 символов')
    })

    // A segmented meter's words: a part out of a count, and how many are
    // late, in the plural form the count takes.
    it('writes a count and how many are late', () => {
      expect(messagesFor('en-US').countOf(2, 4)).toBe('2 of 4')
      expect(messagesFor('en-US').late(1)).toBe('1 late')
      expect(messagesFor('pl-PL').late(1)).toBe('1 spóźniony')
      expect(messagesFor('pl-PL').late(5)).toBe('5 spóźnionych')
      expect(messagesFor('fr-FR').countOf(1200, 4000)).toMatch(
        /^1\s200 sur 4\s000$/u,
      )
    })

    // The six locales whose carousel writes "2/6": a meter's count says
    // them in words, a postposition or a counter where the language has one
    // and the case of the whole where it does not, with figures only past
    // the eight segments a meter draws.
    it.each([
      ['et-EE', '2 neljast'],
      ['fi-FI', '2 neljästä'],
      ['hu-HU', '4 közül 2'],
      ['ja-JP', '4件中2件'],
      ['ko-KR', '4개 중 2개'],
      ['tr-TR', 'dörtte 2'],
    ])('says a count in words in %s', (locale, expected) => {
      expect(messagesFor(locale).countOf(2, 4)).toBe(expected)
      expect(messagesFor(locale).slideLabel(2, 4)).toBe('2/4')
    })

    // A reorderable list row's place, which four locales write as an
    // ordinal where a meter's count is a quantity; the rest share the count.
    it.each([
      ['de-DE', '3 von 5'],
      ['en-US', '3 of 5'],
      ['fi-FI', '3 viidestä'],
      ['ja-JP', '5件中3番目'],
      ['ko-KR', '5개 중 3번째'],
      ['zh-CN', '第 3 项，共 5 项'],
      ['zh-TW', '第 3 項，共 5 項'],
    ])("writes a row's place in %s", (locale, expected) => {
      expect(messagesFor(locale).reorderPosition(3, 5)).toBe(expected)
    })

    it("keeps a meter's count apart from a row's place", () => {
      expect(messagesFor('ja-JP').countOf(3, 5)).toBe('5件中3件')
      expect(messagesFor('zh-CN').countOf(3, 5)).toBe('5 项中的 3 项')
    })

    it('falls back to figures past eight where the whole takes a case', () => {
      expect(messagesFor('fi-FI').countOf(2, 9)).toBe('2/9')
      expect(messagesFor('fi-FI').countOf(1, 8)).toBe('1 kahdeksasta')
      expect(messagesFor('tr-TR').countOf(3, 6)).toBe('altıda 3')
    })

    // A timeline's words: the now mark with its time, and how many done rows
    // its earlier part holds, in the plural form the count takes.
    it("writes a timeline's now mark and its earlier count", () => {
      expect(messagesFor('en-US').now('2:15 PM')).toBe('Now, 2:15 PM')
      expect(messagesFor('en-US').earlier).toBe('Earlier')
      expect(messagesFor('en-US').doneCount(5)).toBe('5 done')
      expect(messagesFor('pl-PL').doneCount(1)).toBe('1 zrobiony')
      expect(messagesFor('pl-PL').doneCount(5)).toBe('5 zrobionych')
    })

    // Arabic's count is an impersonal passive in every plural form, so no
    // form agrees in another gender than the rest.
    it("writes Arabic's earlier count in one construction", () => {
      const ar = messagesFor('ar-AE')
      expect(ar.doneCount(1)).toBe('تم إنجاز واحد')
      expect(ar.doneCount(2)).toBe('تم إنجاز اثنين')
      for (const count of [0, 3, 11, 100]) {
        expect(ar.doneCount(count)).toMatch(/^تم إنجاز \S+$/u)
      }
    })
  })

  describe("in the I18nProvider's locale", () => {
    let original: PropertyDescriptor | undefined

    beforeEach(() => {
      original = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: vi.fn<(text: string) => Promise<void>>(async () => {}),
        },
      })
    })

    afterEach(() => {
      if (original === undefined) {
        // @ts-expect-error -- removing a property the platform normally owns
        delete navigator.clipboard
      } else {
        Object.defineProperty(navigator, 'clipboard', original)
      }
    })

    // React Aria points a pending button's name at its progress bar as well,
    // so an English ring left a French button named half in English.
    it('names the pending ring of an IconButton and a Button', () => {
      const icon = inFrench(
        <IconButton aria-label="Ajouter" isPending>
          <svg />
        </IconButton>,
      )
      expect(
        icon.getByRole('progressbar', { name: 'Chargement' }),
      ).not.toBeNull()
      expect(
        icon.getByRole('button', { name: 'Ajouter Chargement' }),
      ).not.toBeNull()
      icon.unmount()

      const button = inFrench(<Button isPending>Label</Button>)
      expect(
        button.getByRole('progressbar', { name: 'Chargement' }),
      ).not.toBeNull()
    })

    it('names the loading-more row of a collection', () => {
      const view = inFrench(
        <List aria-label="Label">
          <List.Item id="first">First item</List.Item>
          <List.LoadMore isLoading />
        </List>,
      )
      expect(
        view.getByRole('progressbar', { name: 'Chargement de la suite' }),
      ).not.toBeNull()
    })

    it('says when a collection is empty', () => {
      const view = inFrench(<ListBox aria-label="Label">{[]}</ListBox>)
      expect(view.getByText('Aucun résultat')).not.toBeNull()
    })

    it('labels the copy button and announces the copy', async () => {
      const view = inFrench(<CopyField value="Value" />)
      const button = view.getByRole('button', { name: 'Copier' })

      await act(async () => {
        button.click()
        await Promise.resolve()
      })

      expect(view.getByRole('status').textContent).toBe('Copié')
    })

    it('says the character limit, singular for one', () => {
      const twenty = inFrench(<TextField label="Label" maxLength={20} />)
      expect(twenty.getByText('Jusqu’à 20 caractères')).not.toBeNull()
      twenty.unmount()

      const one = inFrench(<TextField label="Label" maxLength={1} />)
      expect(one.getByText('Jusqu’à 1 caractère')).not.toBeNull()
    })

    it('announces that the character limit is reached', () => {
      const view = inFrench(
        <TextField
          characterCount
          defaultValue="abcde"
          label="Label"
          maxLength={5}
        />,
      )
      expect(view.getByRole('status').textContent).toBe(
        'Limite de caractères atteinte',
      )
    })

    it("still takes the call site's own words over the table's", () => {
      const view = inFrench(
        <IconButton aria-label="Ajouter" isPending pendingLabel="Patientez">
          <svg />
        </IconButton>,
      )
      expect(
        view.getByRole('progressbar', { name: 'Patientez' }),
      ).not.toBeNull()
    })
  })
})
