import {
  arrowBackPath,
  arrowDownwardPath,
  arrowDropDownPath,
  arrowUpwardPath,
  calendarPath,
  checkCirclePath,
  checkPath,
  chevronDownPath,
  chevronEndPath,
  clockPath,
  closePath,
  errorPath,
  keyboardPath,
  minusPath,
  personPath,
  plusPath,
  searchPath,
} from '@kanso-labs/kanso-ui-core/glyphs'
import * as stylex from '@stylexjs/stylex'
import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import * as glyphs from '.'

// Sized the way every call site sizes a glyph, by a class of its own, with
// padding besides so the box model shows in the width: 24 under
// `border-box`, 28 under the `content-box` an svg starts from.
const probeStyles = stylex.create({
  sized: {
    blockSize: '24px',
    inlineSize: '24px',
    padding: '2px',
  },
})

// The paths @kanso-labs/kanso-ui-core publishes, read from the package rather
// than from the source under test, so a glyph drawing any other path fails its
// case. react-native-kanso-ui draws the same ones.
//
// The info, warning, pause, drag indicator and swap glyphs are the five
// drawn here until the package carries them, so their paths are written out:
// Material Symbols' on the same 24-unit grid.
const PATHS: Record<keyof typeof glyphs, string> = {
  ArrowBackGlyph: arrowBackPath,
  ArrowDownwardGlyph: arrowDownwardPath,
  ArrowDropDownGlyph: arrowDropDownPath,
  ArrowUpwardGlyph: arrowUpwardPath,
  CalendarGlyph: calendarPath,
  CheckCircleGlyph: checkCirclePath,
  CheckGlyph: checkPath,
  ChevronDownGlyph: chevronDownPath,
  ChevronEndGlyph: chevronEndPath,
  ClockGlyph: clockPath,
  CloseGlyph: closePath,
  DragIndicatorGlyph:
    'M9 20q-.825 0-1.412-.587T7 18t.588-1.412T9 16t1.413.588T11 18t-.587 1.413T9 20m6 0q-.825 0-1.412-.587T13 18t.588-1.412T15 16t1.413.588T17 18t-.587 1.413T15 20m-6-6q-.825 0-1.412-.587T7 12t.588-1.412T9 10t1.413.588T11 12t-.587 1.413T9 14m6 0q-.825 0-1.412-.587T13 12t.588-1.412T15 10t1.413.588T17 12t-.587 1.413T15 14M9 8q-.825 0-1.412-.587T7 6t.588-1.412T9 4t1.413.588T11 6t-.587 1.413T9 8m6 0q-.825 0-1.412-.587T13 6t.588-1.412T15 4t1.413.588T17 6t-.587 1.413T15 8',
  ErrorGlyph: errorPath,
  IndeterminateGlyph: minusPath,
  InfoGlyph:
    'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z',
  KeyboardGlyph: keyboardPath,
  MinusGlyph: minusPath,
  PauseGlyph: 'M14 19V5h4v14h-4Zm-8 0V5h4v14H6Z',
  PersonGlyph: personPath,
  PlusGlyph: plusPath,
  SearchGlyph: searchPath,
  SwapVertGlyph:
    'M8 13V5.825L5.425 8.4L4 7l5-5l5 5l-1.425 1.4L10 5.825V13zm7 9l-5-5l1.425-1.4L14 18.175V11h2v7.175l2.575-2.575L20 17z',
  VisibilityGlyph:
    'M12 16q1.875 0 3.188-1.312T16.5 11.5t-1.312-3.187T12 7T8.813 8.313T7.5 11.5t1.313 3.188T12 16m0-1.8q-1.125 0-1.912-.788T9.3 11.5t.788-1.912T12 8.8t1.913.788t.787 1.912t-.787 1.913T12 14.2m0 4.8q-3.65 0-6.65-2.037T1 11.5q1.35-3.425 4.35-5.462T12 4t6.65 2.038T23 11.5q-1.35 3.425-4.35 5.463T12 19m0-2q2.825 0 5.188-1.487T20.8 11.5q-1.25-2.525-3.613-4.012T12 6T6.813 7.488T3.2 11.5q1.25 2.525 3.613 4.013T12 17',
  VisibilityOffGlyph:
    'm16.1 13.3l-1.45-1.45q.225-1.175-.675-2.2t-2.325-.8L10.2 7.4q.425-.2.863-.3T12 7q1.875 0 3.188 1.313T16.5 11.5q0 .5-.1.938t-.3.862m3.2 3.15l-1.45-1.4q.95-.725 1.688-1.587T20.8 11.5q-1.25-2.525-3.588-4.012T12 6q-.725 0-1.425.1T9.2 6.4L7.65 4.85q1.025-.425 2.1-.638T12 4q3.775 0 6.725 2.087T23 11.5q-.575 1.475-1.513 2.738T19.3 16.45m.5 6.15l-4.2-4.15q-.875.275-1.762.413T12 19q-3.775 0-6.725-2.087T1 11.5q.525-1.325 1.325-2.463T4.15 7L1.4 4.2l1.4-1.4l18.4 18.4zM5.55 8.4q-.725.65-1.325 1.425T3.2 11.5q1.25 2.525 3.588 4.013T12 17q.5 0 .975-.062t.975-.138l-.9-.95q-.275.075-.525.113T12 16q-1.875 0-3.187-1.312T7.5 11.5q0-.275.038-.525t.112-.525zm4.2 4.2',
  WarningGlyph: 'M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z',
}

const PATH_OF = new Map<string, string>(Object.entries(PATHS))

const CASES = Object.entries(glyphs).map(([name, Glyph]) => ({ Glyph, name }))

describe('glyphs', () => {
  it.each(CASES)('sizes $name in its own box', ({ Glyph }) => {
    const view = render(<Glyph {...stylex.props(probeStyles.sized)} />)
    const svg = view.container.querySelector('svg')
    if (svg === null) {
      throw new Error('expected the glyph to draw an svg')
    }

    expect(getComputedStyle(svg).boxSizing).toBe('border-box')
    expect(svg.getBoundingClientRect().width).toBe(24)
  })

  // The glyph's own class is merged with the call site's rather than
  // replacing it, and the rest of what it draws is untouched.
  it.each(CASES)('keeps the call site on $name', ({ Glyph }) => {
    const view = render(<Glyph className="call-site" data-testid="glyph" />)
    const svg = view.getByTestId('glyph')

    expect(svg.classList.contains('call-site')).toBe(true)
    expect(svg.getAttribute('aria-hidden')).toBe('true')
    expect(svg.getAttribute('viewBox')).toBe('0 0 24 24')
    expect(svg.querySelector('path')).not.toBeNull()
  })

  it.each(CASES)("draws the package's path for $name", ({ Glyph, name }) => {
    const view = render(<Glyph />)
    const paths = [...view.container.querySelectorAll('svg path')]

    expect(paths.map((path) => path.getAttribute('d'))).toEqual([
      PATH_OF.get(name),
    ])
  })
})
