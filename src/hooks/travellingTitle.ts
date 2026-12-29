// How far a following app bar's headline travels, and where: from its place in
// the page head to the title of the top bar, as one title that shrinks on its
// way. It is a shared-element transition whose progress is how far the page is
// scrolled. Both ends are laid out by the bar as ever, and this reads where
// they are and works out the transform that takes the one onto the other.
//
// - **The headline is moved, and the top bar's title only takes its place.**
//   The bar then ends as it always has, whatever the headline: on one line, cut
//   at its end, in the room between the slots. Where the two are the same words
//   in one place, they change in a step: letters drawn twice are heavier, since
//   their soft edges add up, and letters part drawn are lighter.
// - **It hangs from the start of its first baseline**, which is the one point
//   the two ends share whatever their type.
// - **It has a factor for each axis.** Its height goes by the two type sizes.
//   Its width goes by the words as each end sets them, since two roles differ
//   in letter spacing, and a font with an optical size axis draws other letters
//   at each size: by the type size alone a long line would end some pixels off.
// - **It is small, and in its column, before it reaches the controls**, and
//   until its baseline is the title's it moves with the page and no more.
// - **Words that do not fit beside the controls fade as it shrinks**, behind a
//   patch of the headline's own in the bar's colour, which starts softly at the
//   end of the room. A bar one sees through has no colour to do that with.
// - **Nothing is clipped on the way.** Later lines are gone before they would
//   leave the bar, or reach the subtitle coming up under them. Where there is
//   no time for that, or the headline would end past the bar's own edge, it does
//   not travel.
//
// Lengths are in the bar's own pixels, and an offset is how far the page has
// scrolled since the bar began to leave.

/** The bar's own elements that a title travels between and past. */
type Ends = {
  bar: Element
  copy: HTMLElement
  /** Where the slots' own content ends below the top of the row. */
  foot: number
  headline: HTMLElement
  row: Element
  /** The line under the title, where there is one. */
  small: Element | null
  /** The line under the headline, where there is one. */
  subtitle: Element | null
}

/** What was read of the two ends, none of which the scroll changes. */
type Places = {
  /** How far under its baseline the headline's box goes, at its own size. */
  below: number
  /** The room the headline is laid out in. */
  box: number
  /** How far under its first baseline what the headline draws goes. */
  deep: number
  /** How far down the headline's box its first baseline is. */
  down: number
  /** How far the bar goes, from the headline's start. */
  edge: number
  /** The slots' foot, from the top of the row. */
  foot: number
  /** The first baseline of the headline, from the top of the row. */
  from: number
  /** How far the patch goes past the headline's box, for what hangs out. */
  hangs: { above: number; below: number }
  /** The headline's height. */
  height: number
  /** Whether the text runs right to left. */
  isMirrored: boolean
  /** Whether the title draws anything but the headline's first line, smaller. */
  isOther: boolean
  /** Whether what is behind the bar shows through its colour. */
  isSheer: boolean
  /** The lines the headline takes. */
  lines: number
  /** How far the top bar's room goes, from the headline's start. */
  room: number
  /** The title's size as a share of the headline's, along each axis. */
  scale: { block: number; inline: number }
  /** How far the title starts from where the headline does, along the line. */
  shift: number
  /** Where the words under the title start, from the top of the row. */
  small: number | undefined
  /** How far above its baseline what the headline draws goes, at its own size. */
  tall: number
  /** The baseline of the title, from the top of the row. */
  to: number
  /** What comes under the headline, from the top of the row. */
  under: number | undefined
  /** The widest of the headline's lines. */
  width: number
}

type Span = { from: number; to: number }

type Travel = {
  /**
   * The offset from which the headline draws nothing over the line under the
   * title: once it has come up past it, or once its later lines have gone.
   */
  clear: number
  /** What it is handed over that once the headline has gone. */
  gone: Record<string, string>
  /** What the bar's styles draw it from, besides the offsets. */
  properties: Record<string, string>
  /** The offsets it is drawn between. */
  spans: Record<'dock' | 'swap' | 'travel', Span>
}

// The least of the scroll left once the headline is in the title's place.
const SWAP = 8

// How much of the way up the headline takes to shrink and to move aside, at the
// most. It is quicker where it would reach the slots' controls before that.
const EARLY = 0.62

// The length of the change where the two hold other words past the headline's
// first line. A step would be seen there, so they cross.
const CROSSING = 16

// How far before the end of the room the words that go past it begin to fade.
const SOFT = 24

// How far something in the headline, such as an icon, may be from what the title
// draws in its place before the two are seen as two. Past what one line height
// and the other set a box of words apart by.
const SAME = 3

/** What the bar may be handed once the headline has gone. */
const GONE = ['--app-bar-gone-clip', '--app-bar-gone-events'] as const

/** What else the bar may be handed, besides the offsets. */
const PROPERTIES = [
  '--app-bar-dock',
  '--app-bar-fade',
  '--app-bar-fade-at',
  '--app-bar-fade-clip',
  '--app-bar-fade-foot',
  '--app-bar-fade-paper',
  '--app-bar-fade-shown',
  '--app-bar-fade-top',
  '--app-bar-hug',
  '--app-bar-origin',
  '--app-bar-raised',
  '--app-bar-swap-pace',
  '--app-bar-travel',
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

/** Whether what is behind an element shows through its colour. */
function isSheer(element: Element) {
  const color = getComputedStyle(element).backgroundColor
  const [, alpha = '1'] = /^(?:rgba\(.*,|.*\/)\s*([\d.]+)\)$/u.exec(color) ?? []
  return Number(alpha) < 1
}

/** Reads a headline as it is laid out, wherever it is drawn. */
function laidOut<T>(headline: HTMLElement, read: () => T): T {
  return during(
    headline,
    { 'inline-size': 'auto', transform: 'none', translate: 'none' },
    read,
  )
}

/** A length in an element's own pixels, whatever draws it larger. */
function lengthOf(element: Element, property: string) {
  return (
    Number.parseFloat(getComputedStyle(element).getPropertyValue(property)) || 0
  )
}

/**
 * Where the baseline of a line's first line is, and how far its face goes above
 * and below it, as drawn. An empty box is put in the line to ask: no range says where a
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
    const { height: face, top } = place.getBoundingClientRect()
    const natural = wordsOf(line).width
    // On one line, in a box as tall as it was: a shorter page may no longer
    // reach the offset it is scrolled to.
    const height = `${lengthOf(line, 'height')}px`
    return during(
      line,
      { 'min-block-size': height, 'white-space': 'nowrap' },
      () => {
        const whole = wordsOf(line).width
        stand.style.cssText = 'display: inline-block'
        const tall =
          stand.getBoundingClientRect().bottom -
          place.getBoundingClientRect().top
        return { baseline: top + tall, deep: face - tall, natural, tall, whole }
      },
    )
  } finally {
    place.remove()
  }
}

/** What a line holds besides words, each of which has a box of its own. */
function partsOf(line: Element) {
  return Array.from(line.querySelectorAll(':not(svg *)'))
}

/**
 * Reads the two ends of the travel, or nothing where one of them cannot be
 * read. What is read is the same at every scroll offset, and wherever the
 * headline has travelled. `drawn` is how much larger than its own pixels the
 * bar is drawn.
 */
function placesOf(
  { bar, copy, foot, headline, row, small: line, subtitle }: Ends,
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
    // Where each part of the headline is once it is small, and where the title
    // has it. An icon of a fixed size is as large there as here.
    const parts = partsOf(headline)
    const copies = partsOf(title)
    const isAlike =
      parts.length === copies.length &&
      parts.every((part, index) => {
        const here = part.getBoundingClientRect()
        const there = copies[index].getBoundingClientRect()
        return [
          here.width * inline - there.width,
          here.height * block - there.height,
          away(here, 'start') * inline -
            (away(there, 'start') - away(titleBox, 'start')),
          (here.bottom - large.baseline) * block -
            (there.bottom - small.baseline),
        ].every((apart) => Math.abs(apart) <= SAME * drawn)
      })
    const drawnIn = [
      wordsOf(headline),
      ...parts.map((part) => part.getBoundingClientRect()),
    ]
    const lowest = Math.max(...drawnIn.map(({ bottom }) => bottom))
    const highest = Math.min(...drawnIn.map(({ top }) => top))
    // And a pixel more, since the two would end part of the way through one, and
    // a line of what is behind would show there: of a selection, in Firefox.
    const hang = (out: number) => Math.max(0, out) / drawn + 1
    const top = row.getBoundingClientRect().top
    return {
      below: (box.bottom - large.baseline) / drawn,
      box: box.width / drawn,
      deep:
        Math.max(large.deep, lines > 1 ? 0 : lowest - large.baseline) / drawn,
      down: (large.baseline - box.top) / drawn,
      edge: away(bar.getBoundingClientRect(), 'end') / drawn,
      foot,
      from: (large.baseline - top) / drawn,
      hangs: {
        above: hang(box.top - highest),
        below: hang(lowest - box.bottom),
      },
      height: box.height / drawn,
      isMirrored,
      isOther: lines > 1 || small.whole > room.width + 0.5 || !isAlike,
      isSheer: isSheer(bar),
      lines,
      room: away(room, 'end') / drawn,
      scale: { block, inline },
      shift: away(titleBox, 'start') / drawn,
      small: line ? (wordsOf(line).top - room.top) / drawn : undefined,
      tall: Math.max(large.tall, large.baseline - highest) / drawn,
      // The top bar is stuck, so what is in it is counted from its own top,
      // which is the row's while the bar is open.
      to: (small.baseline - room.top) / drawn,
      under: subtitle
        ? (subtitle.getBoundingClientRect().top - top) / drawn
        : undefined,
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
  const { below, down, foot, isMirrored, isOther, lines, scale, shift } = places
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
  // Where the last of its lines, docked, would meet what comes up under it: the
  // subtitle, or the foot of the bar. A headline of one line is in the top bar.
  const crosses =
    (places.under ?? strip + range) - (places.to + below * scale.block)
  const last = lines > 1 ? Math.min(range, crosses) : range
  // How far it goes along the bar once it is small, in words and as a box. The
  // way there is a straight one, so it goes no further before that. A box of one
  // line may be made narrower. That is by whole pixels, so that its words stay
  // on the ones they are drawn on at rest, and never by the last one, which a
  // width rounded down would break the line for.
  const words = shift + places.width * scale.inline
  const spare = Math.max(0, Math.floor(places.box - places.width - 1))
  const hug = places.box - (lines > 1 ? 0 : spare)
  const isTooWide = shift + hug * scale.inline > places.edge
  const spills = words > places.room + 0.5
  if (last < dock + SWAP || isTooWide || (spills && places.isSheer)) {
    return undefined
  }
  // The one title gives way to the other as it lands, whose last pixel of way
  // hides the change. A step has one offset here, and `--app-bar-swap-pace`
  // holds the two titles as they are until then.
  const swap = {
    from: dock,
    to: isOther ? Math.min(last, dock + CROSSING) : dock,
  }
  // From the end of the shrinking it comes up a pixel for each of the scroll.
  const past =
    dock +
    places.to +
    places.deep * scale.block -
    (places.small ?? Number.POSITIVE_INFINITY)
  const clear = lines > 1 ? swap.to : Math.max(early, Math.min(dock, past))

  const aside = isMirrored ? -shift : shift
  // The patch over the words past the room, in the headline's own pixels.
  const soft = Math.max(0, Math.min(SOFT, places.room - shift)) / scale.inline
  const fades = Math.max(0, (places.room - shift) / scale.inline - soft)
  return {
    clear,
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
      '--app-bar-origin': `${isMirrored ? '100%' : '0%'} ${down}px`,
      '--app-bar-raised': '1',
      '--app-bar-travel': `translate(${aside}px, ${dock - way}px) scale(${scale.inline}, ${scale.block})`,
      ...(!isOther && { '--app-bar-swap-pace': 'steps(1)' }),
      ...(spills && {
        '--app-bar-fade': `linear-gradient(to ${isMirrored ? 'left' : 'right'}, transparent, black ${soft}px)`,
        '--app-bar-fade-at': `${fades}px`,
        '--app-bar-fade-clip': 'text',
        '--app-bar-fade-foot': `${-places.hangs.below}px`,
        // Nothing, for the bar's own colour to be inherited in its place.
        '--app-bar-fade-paper': 'initial',
        '--app-bar-fade-shown': 'visible',
        '--app-bar-fade-top': `${-places.hangs.above}px`,
      }),
      // Its box is as wide as the page head, which beside a wide slot would
      // scroll the page sideways though its words are short of the edge.
      ...(shift + places.box * scale.inline > places.edge && {
        '--app-bar-hug': `${hug}px`,
      }),
    },
    spans: {
      dock: { from: dock, to: range },
      swap,
      travel: { from: 0, to: early },
    },
  }
}

/** The box around the words of a line, as drawn. */
function wordsOf(line: Element) {
  const words = document.createRange()
  words.selectNodeContents(line)
  return words.getBoundingClientRect()
}

export type { Places, Span, Travel }

export { GONE, isSheer, laidOut, partsOf, placesOf, PROPERTIES, travelBetween }
