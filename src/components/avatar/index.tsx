'use client'

import type { ImgHTMLAttributes } from 'react'

import type { PersonTone } from '../../mark/styles'
import type { RenderComponentProps } from '../../render/useRender'

import { warnDeprecated } from '../../deprecation'
import Mark from '../../mark'

// A person, drawn as Kanso's Avatar page draws one: a circle holding their
// photo, or until it loads and if it fails, their initial in the voice face.
// The box, the sizes, the tones, the photo's loading and the labelling are
// the mark's in `src/mark`, which ProductIcon draws a thing through as well.
//
// The sizes are the page's three, 28, 36 and 56px: `sm` for a stack beside a
// title, `md` for a row's lead and the app bar, `lg` for a large lead. The
// tones are its three styles, which say who the person is rather than tell
// people apart: `ink` for the person signed in, the tonal `neutral` on
// `container` for anyone else, and `accent` on `accent-soft` for a persona
// that speaks for the product, never for a person. `group` draws a team as
// the page's rounded square. A person keeps one style everywhere, which is
// the consuming app's to keep, since it is the app that knows who is signed
// in.
//
// Material Design's five tones are deprecated. They still draw, as the
// tonal `neutral`, the page's default, and say so once in development.
//
// Kanso draws the initial and leaves a second one to the name beside it, so
// two initials, as `name` gives them, are drawn at the page's size: they fit
// the 36 and 56px discs, and run close to the 28px one's edge.
//
// An avatar is static, as the page draws it. One that opens a profile or a
// menu goes inside an IconButton, which carries the person's name, the 48px
// target and the focus ring.

// Material Design's tones, which draw as `neutral` now.
const DEPRECATED_TONES = new Set([
  'negative',
  'positive',
  'primary',
  'secondary',
  'tertiary',
])

type AvatarProps = {
  /**
   * Hides the avatar from assistive technology, for one beside the person's
   * name — a row whose headline is the name, a byline — where it would
   * otherwise announce the name a second time. `name` still supplies the
   * initials, and is not announced.
   * @default false
   */
  decorative?: boolean
  /**
   * Draws a team rather than a person: Kanso's rounded square in place of
   * the circle. Use the circle for a person, and the square for a team, never
   * the other way round.
   * @default false
   */
  group?: boolean
  /**
   * Attributes for the picture's own `<img>`: a `srcSet` and `sizes` for a
   * screen's density, a `referrerPolicy` or `crossOrigin` for where it is
   * served from, a `fetchPriority`, or `loading` and `decoding`, which are
   * `lazy` and `async` unless given.
   */
  imgProps?: Pick<
    ImgHTMLAttributes<HTMLImageElement>,
    | 'crossOrigin'
    | 'decoding'
    | 'fetchPriority'
    | 'loading'
    | 'referrerPolicy'
    | 'sizes'
    | 'srcSet'
  >
  /**
   * The person this represents. Supplies both the initials and the accessible
   * name, so a screen reader announces who it is rather than reading two
   * letters aloud.
   *
   * A display name, as a reader would see it written: the initials are its
   * first and last words. A title before the name ("Dr."), a generational
   * suffix after it ("Jr.", "III") and an aside in brackets at its end
   * ("(she/her)") are passed over, as is punctuation a word opens with. A
   * name written without spaces between its words, as Japanese and Chinese
   * names are, is one word, and takes one initial.
   */
  name: string
  /**
   * Whether an avatar with no initials to take, for a blank `name`, draws
   * the anonymous person glyph. `false` leaves the tinted disc empty,
   * for a loading skeleton.
   * @default true
   */
  showPersonIcon?: boolean
  /**
   * Diameter, as Kanso's Avatar page gives it: `sm` 28px for a stack beside
   * a title, `md` 36px for a row's lead and the app bar, `lg` 56px for a
   * large lead.
   * @default 'md'
   */
  size?: 'lg' | 'md' | 'sm'
  /**
   * A photo to show in place of the initials. The initials stay until it has
   * loaded, and come back if it fails.
   */
  src?: string
  /**
   * Who the person is, as one of Kanso's three avatar styles: `ink` for the
   * person signed in, `neutral`, the tonal style on `container`, for anyone
   * else, and `accent`, on `accent-soft`, for a persona that speaks for the
   * product — never for a person. Give each person one style everywhere.
   *
   * `negative`, `positive`, `primary`, `secondary` and `tertiary` are
   * deprecated: they draw as `neutral`, and warn once in development.
   * @default 'neutral'
   */
  tone?: AvatarTone
} & Omit<RenderComponentProps<'span'>, 'children'>

/**
 * Who an avatar's person is, as Kanso's Avatar page styles them: `neutral`
 * for anyone, `ink` for the person signed in, `accent` for the product. The
 * Material Design tones, `primary`, `secondary`, `tertiary`, `positive` and
 * `negative`, still type-check, and draw as `neutral`.
 */
type AvatarTone =
  | 'accent'
  | 'ink'
  | 'negative'
  | 'neutral'
  | 'positive'
  | 'primary'
  | 'secondary'
  | 'tertiary'

/**
 * A person, as a circle holding their photo or, until it loads or when there
 * is none, their initials. `name` is both where the initials come from and
 * what a screen reader announces, so it is required even with a photo.
 *
 * ```tsx
 * <Avatar name="Ada Lovelace" src={photo} size="lg" />
 * <Avatar name="Grace Hopper" tone="ink" />
 * <Avatar group name="Label" />
 * ```
 *
 * When the person's name is already written next to the avatar, mark it
 * `decorative`, so a screen reader reads the name once.
 *
 * Reach for ProductIcon when what is drawn is not a person. It keeps
 * Material Design's sizes until its own family moves, so the two no longer
 * measure the same at a given `size`.
 *
 * The call site's `className` and `style` land on the circle.
 */
function Avatar({
  group = false,
  size = 'md',
  tone = 'neutral',
  ...props
}: AvatarProps) {
  if (DEPRECATED_TONES.has(tone)) {
    warnDeprecated(
      'Avatar',
      `tone="${tone}"`,
      'Use tone="ink" for the person signed in, "neutral" for anyone else or "accent" for the product',
    )
  }
  const drawn: PersonTone =
    tone === 'accent' || tone === 'ink' ? tone : 'neutral'
  return (
    <Mark {...props} kind="person" size={size} square={group} tone={drawn} />
  )
}

export type { AvatarProps, AvatarTone }

export default Avatar
