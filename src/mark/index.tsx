import type { ImgHTMLAttributes } from 'react'

import * as stylex from '@stylexjs/stylex'
import { useLocale } from 'react-aria-components'

import type { RenderComponentProps } from '../render/useRender'
import type { MarkSize, MarkTone, PersonTone } from './styles'

import { PersonGlyph } from '../glyphs'
import { useImageLoadingStatus } from '../hooks/useImageLoadingStatus'
import { useRender } from '../render/useRender'
import { mergeStyles } from '../styles/merge'
import { initialOfThing, initialsOfPerson } from './initials'
import { markStyles } from './styles'

// What each kind of mark is drawn as. The header of `./styles` says why the
// two differ where they do; everything not in this table is the same for
// both.
const KINDS = {
  person: {
    fit: markStyles.cover,
    initials: initialsOfPerson,
    shape: markStyles.circle,
    tintsFallback: false,
  },
  thing: {
    fit: markStyles.contain,
    initials: initialOfThing,
    shape: markStyles.square,
    tintsFallback: true,
  },
} as const

const KANSO_SIZES = {
  lg: markStyles.kansoLg,
  md: markStyles.kansoMd,
  sm: markStyles.kansoSm,
}

const KANSO_TONES = {
  accent: markStyles.kansoToneAccent,
  ink: markStyles.kansoToneInk,
  neutral: markStyles.kansoToneNeutral,
}

type MarkProps = {
  /**
   * Hides the mark from assistive technology, for one beside the name it
   * stands for, which would otherwise be announced twice.
   */
  decorative?: boolean | undefined
  /** Attributes for the picture's own `<img>`, as Avatar and ProductIcon take them. */
  imgProps?:
    | Pick<
        ImgHTMLAttributes<HTMLImageElement>,
        | 'crossOrigin'
        | 'decoding'
        | 'fetchPriority'
        | 'loading'
        | 'referrerPolicy'
        | 'sizes'
        | 'srcSet'
      >
    | undefined
  /** Supplies the fallback's initials, and the accessible name unless decorative. */
  name: string
  /**
   * Whether a person with no initials to take — a blank name — draws the
   * anonymous person glyph, or an empty disc, as a loading skeleton wants.
   */
  showPersonIcon?: boolean | undefined
  size: MarkSize
  /**
   * Draws a person's mark as Kanso's rounded square, for a team, rather than
   * the circle. A thing's mark is a square already.
   */
  square?: boolean | undefined
  /** An image to show in place of the initials once it has loaded. */
  src?: string
} & Omit<RenderComponentProps<'span'>, 'children'> &
  ({ kind: 'person'; tone: PersonTone } | { kind: 'thing'; tone: MarkTone })

/**
 * The small identity mark Avatar and ProductIcon both render: an image once
 * it has loaded, initials until then or if it fails, named for whoever or
 * whatever it stands for. Shared rather than written into each, so a fix to
 * one reaches both. Not a component of the library's own and not exported
 * from the package; see `src/chip` for the same arrangement around a chip's
 * pill.
 */
function Mark({
  decorative = false,
  imgProps,
  kind,
  name,
  render,
  showPersonIcon = true,
  size,
  square = false,
  src,
  tone,
  ...props
}: MarkProps) {
  const { fit, initials, shape, tintsFallback } = KINDS[kind]
  // A person's mark is Kanso's Avatar; a thing's keeps Material Design's
  // until ProductIcon's own family moves — see ./styles.
  const kanso = kind === 'person'
  // The image is rendered from the start and shown once it has loaded, and
  // the initials stay until then and come back if it fails — see
  // useImageLoadingStatus.
  const { onError, onLoad, previous, ref, status } = useImageLoadingStatus(src)
  const { locale } = useLocale()
  const fallback = initials(name, locale)

  // role/aria-label rather than letting the initials be read: "AL" is not
  // what anyone means to announce. Marking the root as an image also makes
  // its contents presentational, so the image and the initials can't be
  // announced a second time underneath the name. A span rather than an
  // <img>, which is void: this element's whole job is to hold the initials
  // shown when there is no image, or none has loaded yet.
  //
  // A blank name — one still loading, say — names nothing, so the mark is
  // then a plain element rather than an image with no name, which a screen
  // reader reads as a bare "image". Its empty initials, or its image with an
  // empty alt, leave it nothing to announce.
  //
  // A decorative mark is hidden outright. Beside the name it stands for — a
  // list row whose headline is the person — the name came out twice, once as
  // the image and once as the text, and with no role the initials would be
  // read as bare letters instead.
  const named = !decorative && name.trim() !== ''

  // The initials while no picture shows: before the first loads, and once
  // one fails. They are left out under a picture rather than kept beneath
  // it, since a letterboxed logo would show them through its transparent
  // parts.
  const showsPicture = status === 'loaded' || previous !== undefined
  let initialsNode = null
  if (!showsPicture && kind === 'person' && fallback === '') {
    // A person with no initials to take — a blank name, one still loading —
    // draws Material Design's anonymous person in the tone's on-container
    // colour, where it drew an empty disc. Decoration: a blank name is
    // unnamed, and the glyph announces nothing either.
    initialsNode = showPersonIcon ? (
      <PersonGlyph {...stylex.props(markStyles.personGlyph)} />
    ) : null
  } else if (!showsPicture) {
    initialsNode = tintsFallback ? (
      <span
        {...stylex.props(
          markStyles.fallback,
          kind === 'thing' && markStyles[tone],
        )}
      >
        {fallback}
      </span>
    ) : (
      fallback
    )
  }

  // Two pictures at most, laid over the initials. The one last loaded stays
  // while a new `src` loads, and the new one is rendered on top of it from
  // the start, hidden until it has loaded: lazy, so an avatar far down an
  // unvirtualised list is not fetched on mount, and decoded off the main
  // thread, both of which the call site can change through `imgProps`. The
  // last loaded one is the resource the browser chose, out of a `srcSet`
  // too, and is cached, so it needs none of those.
  const children = (
    <>
      {initialsNode}
      {previous === undefined ? null : (
        <img
          alt=""
          key={previous}
          src={previous}
          {...stylex.props(markStyles.image, fit)}
        />
      )}
      {src === undefined || status === 'error' ? null : (
        <img
          alt=""
          decoding="async"
          key={src}
          loading="lazy"
          {...imgProps}
          onError={onError}
          onLoad={onLoad}
          ref={ref}
          src={src}
          {...stylex.props(
            markStyles.image,
            fit,
            status !== 'loaded' && markStyles.imagePending,
          )}
        />
      )}
    </>
  )

  return useRender({
    defaultTagName: 'span',
    props: {
      ...(named ? { 'aria-label': name, role: 'img' } : {}),
      ...(decorative ? { 'aria-hidden': true } : {}),
      ...props,
      children,
      ...mergeStyles(
        stylex.props(
          markStyles.base,
          kanso
            ? [
                markStyles.kansoFace,
                square ? markStyles.kansoSquare : markStyles.kansoRound,
                KANSO_SIZES[size],
                KANSO_TONES[tone],
              ]
            : [shape, markStyles[size], !tintsFallback && markStyles[tone]],
        ),
        props,
      ),
    },
    render,
  })
}

export default Mark
