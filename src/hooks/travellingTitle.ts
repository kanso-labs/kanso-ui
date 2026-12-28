// How far a following app bar's headline travels, and where: from its place in
// the page head to the title of the top bar, as one title that shrinks on its
// way. It is a shared-element transition whose progress is how far the page is
// scrolled. Both ends are laid out by the bar as ever, and this reads where
// they are and works out the transform that takes the one onto the other.
//
// - **The headline is moved, and the top bar's title only appears over it.**
//   The bar then ends as it always has, whatever the headline: on one line, cut
//   at its end, in the room between the slots.
// - **It hangs from the start of its first baseline**, which is the one point
//   the two ends share whatever their type.
// - **It has a factor for each axis.** Its height goes by the two type sizes.
//   Its width goes by the words as each end sets them, since two roles differ
//   in letter spacing, and a font with an optical size axis draws other letters
//   at each size: by the type size alone a long line would end some pixels off.
// - **It is small, and in its column, before it reaches the controls**, and
//   until its baseline is the title's it moves with the page and no more.
//
// Lengths are in the bar's own pixels, and an offset is how far the page has
// scrolled since the bar began to leave.

/** The bar's own elements that a title travels between and past. */
type Ends = {
  copy: HTMLElement
  /** Where the slots' own content ends below the top of the row. */
  foot: number
  headline: HTMLElement
  row: Element
}

/** What was read of the two ends, none of which the scroll changes. */
type Places = {
  /** How far under its baseline the headline's box goes, at its own size. */
  below: number
  /** How far down the headline's box its first baseline is. */
  down: number
  /** The slots' foot, from the top of the row. */
  foot: number
  /** The first baseline of the headline, from the top of the row. */
  from: number
  /** The headline's height. */
  height: number
  /** Whether the text runs right to left. */
  isMirrored: boolean
  /** Whether the title shows other words than the headline's first line. */
  isOther: boolean
  /** The lines the headline takes. */
  lines: number
  /** How far the top bar's room goes, from the headline's start. */
  room: number
  /** The title's size as a share of the headline's, along each axis. */
  scale: { block: number; inline: number }
  /** How far the title starts from where the headline does, along the line. */
  shift: number
  /** How far above its baseline the headline's face goes, at its own size. */
  tall: number
  /** The baseline of the title, from the top of the row. */
  to: number
  /** The widest of the headline's lines. */
  width: number
}

type Span = { from: number; to: number }

type Travel = {
  /** What it is handed over that once the headline has gone. */
  gone: Record<string, string>
  /** What the bar's styles draw it from, besides the offsets. */
  properties: Record<string, string>
  /** The offsets it is drawn between. */
  spans: Record<'dock' | 'leave' | 'title' | 'travel', Span>
}

// The least of the scroll left to change titles in once the headline is in the
// title's place.
const SWAP = 8

// How much of the way up the headline takes to shrink and to move aside, at the
// most. It is quicker where it would reach the slots' controls before that.
const EARLY = 0.62

// How much of what is left the title comes in over. The headline goes in the
// rest, so that the ink where the two coincide never thins.
const ARRIVAL = 0.45

// The length of the change where the two hold other words past the headline's
// first line. There they cross, as one over the other would show both.
const CROSSING = 16

/** What the bar is handed, whatever `travelBetween` returns. */
const PROPERTIES = [
  '--app-bar-cover',
  '--app-bar-dock',
  '--app-bar-foot',
  '--app-bar-gone-clip',
  '--app-bar-gone-events',
  '--app-bar-origin',
  '--app-bar-raised',
  '--app-bar-spill',
  '--app-bar-travel',
  ...['dock', 'leave', 'title', 'travel'].flatMap((name) => [
    `--app-bar-${name}-from`,
    `--app-bar-${name}-to`,
  ]),
] as const

/** Adds styles that win over an animation, for as long as `read` takes. */
function during<T>(
  element: HTMLElement,
  styles: Record<string, string>,
  read: () => T,
): T {
  for (const [name, value] of Object.entries(styles)) {
    element.style.setProperty(name, value, 'important')
  }
  try {
    return read()
  } finally {
    for (const name of Object.keys(styles)) {
      element.style.removeProperty(name)
    }
    // By the attribute, which reading brings up to date: Chromium removes none
    // that it has still to write, and then writes an empty one.
    if (element.getAttribute('style') === '') {
      element.removeAttribute('style')
    }
  }
}

/** Reads a headline as it is laid out, wherever it is drawn. */
function laidOut<T>(headline: HTMLElement, read: () => T): T {
  return during(headline, { transform: 'none', translate: 'none' }, read)
}

/** A length in an element's own pixels, whatever draws it larger. */
function lengthOf(element: Element, property: string) {
  return (
    Number.parseFloat(getComputedStyle(element).getPropertyValue(property)) || 0
  )
}

/**
 * Where the baseline of a line's first line is, and how far its face goes above
 * it, as drawn. An empty box is put in the line to ask: no range says where a
 * baseline is, and the first of the content may be an icon or a span in a face
 * of its own. It is inline, since a block of any kind may be broken after, and
 * a first word too long for its line would then leave it. The block inside it,
 * whose foot is on the baseline, is there only while the line cannot break.
 */
function lineOf(line: HTMLElement) {
  const place = document.createElement('span')
  const stand = document.createElement('span')
  stand.style.display = 'none'
  place.append(stand)
  line.prepend(place)
  try {
    const { top } = place.getBoundingClientRect()
    const natural = wordsOf(line)
    // On one line, in a box as tall as it was: a shorter page may no longer
    // reach the offset it is scrolled to.
    const height = `${lengthOf(line, 'height')}px`
    return during(
      line,
      { 'min-block-size': height, 'white-space': 'nowrap' },
      () => {
        const whole = wordsOf(line)
        stand.style.cssText = 'display: inline-block'
        const tall =
          stand.getBoundingClientRect().bottom -
          place.getBoundingClientRect().top
        return { baseline: top + tall, natural, tall, whole }
      },
    )
  } finally {
    place.remove()
  }
}

/**
 * Reads the two ends of the travel, or nothing where one of them cannot be
 * read. What is read is the same at every scroll offset, and wherever the
 * headline has travelled. `drawn` is how much larger than its own pixels the
 * bar is drawn.
 */
function placesOf(
  { copy, foot, headline, row }: Ends,
  drawn: number,
): Places | undefined {
  const title = copy.firstElementChild
  if (!(title instanceof HTMLElement)) {
    return undefined
  }
  return laidOut(headline, () => {
    const box = headline.getBoundingClientRect()
    const titleBox = title.getBoundingClientRect()
    const room = copy.getBoundingClientRect()
    const large = lineOf(headline)
    const small = lineOf(title)
    const block = lengthOf(title, 'font-size') / lengthOf(headline, 'font-size')
    const inline = small.whole / large.whole
    const known = [block, inline, box.width].every(
      (value) => Number.isFinite(value) && value > 0,
    )
    if (!known) {
      return undefined
    }
    const isMirrored = getComputedStyle(headline).direction === 'rtl'
    const away = (edges: DOMRect, side: 'end' | 'start') =>
      isMirrored
        ? box.right - (side === 'start' ? edges.right : edges.left)
        : (side === 'start' ? edges.left : edges.right) - box.left
    const lines = Math.max(
      1,
      Math.round(
        lengthOf(headline, 'height') / lengthOf(headline, 'line-height'),
      ) || 1,
    )
    return {
      below: (box.bottom - large.baseline) / drawn,
      down: (large.baseline - box.top) / drawn,
      foot,
      from: (large.baseline - row.getBoundingClientRect().top) / drawn,
      height: box.height / drawn,
      isMirrored,
      isOther: lines > 1 || small.whole > room.width + 0.5,
      lines,
      room: away(room, 'end') / drawn,
      scale: { block, inline },
      shift: away(titleBox, 'start') / drawn,
      tall: large.tall / drawn,
      // The top bar is stuck, so what is in it is counted from its own top,
      // which is the row's while the bar is open.
      to: (small.baseline - room.top) / drawn,
      width: large.natural / drawn,
    }
  })
}

/**
 * How the headline gets from one place to the other in a bar whose top bar is
 * `strip` tall and which gives back `range`.
 */
function travelBetween(
  places: Places,
  { range, strip }: { range: number; strip: number },
): Travel | undefined {
  const { below, down, foot, isMirrored, isOther, lines, scale } = places
  const way = places.from - places.to
  // Where the headline is in the title's place, with some scroll left to change
  // over in. A slot much taller than the title leaves less than that, and there
  // the headline makes up for it on its way.
  const dock = Math.min(way, range - SWAP)
  if (dock <= 0) {
    return undefined
  }
  // Where the headline, at its small size, would reach the slots' controls.
  const reaches = places.from - foot - places.tall * scale.block
  const early = Math.max(1, Math.min(dock * EARLY, reaches))
  // Where the last of its lines, docked, would cross the foot of the bar.
  const crosses = strip + range - (places.to + below * scale.block)
  const last = Math.max(dock + SWAP, Math.min(range, crosses))
  const middle = dock + (last - dock) * ARRIVAL
  const crossing = { from: dock, to: Math.min(last, dock + CROSSING) }

  const aside = isMirrored ? -places.shift : places.shift
  // What is wider than the top bar's room goes behind the slot at its end.
  const spills = places.shift + places.width * scale.inline > places.room + 0.5
  return {
    gone: {
      // It stands in the top bar, where nobody sees it.
      '--app-bar-gone-events': 'none',
      // Its first line alone, for as long as it has to stand in for a title
      // that a button's label is over.
      ...(lines > 1 && {
        '--app-bar-gone-clip': `inset(0 -100vmax ${places.height * (1 - 1 / lines)}px)`,
      }),
    },
    properties: {
      '--app-bar-dock': `0px ${range - dock}px`,
      '--app-bar-foot': 'clip',
      '--app-bar-origin': `${isMirrored ? '100%' : '0%'} ${down}px`,
      '--app-bar-raised': '1',
      '--app-bar-travel': `translate(${aside}px, ${dock - way}px) scale(${scale.inline}, ${scale.block})`,
      ...(spills && { '--app-bar-cover': 'block', '--app-bar-spill': 'clip' }),
    },
    spans: {
      dock: { from: dock, to: range },
      leave: isOther ? crossing : { from: middle, to: last },
      title: isOther ? crossing : { from: dock, to: middle },
      travel: { from: 0, to: early },
    },
  }
}

/** How wide the words of a line are, as drawn. */
function wordsOf(line: Element) {
  const words = document.createRange()
  words.selectNodeContents(line)
  return words.getBoundingClientRect().width
}

export type { Places, Span, Travel }

export { laidOut, placesOf, PROPERTIES, travelBetween }
