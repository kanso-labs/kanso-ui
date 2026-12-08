import type { ReactNode, SVGProps } from 'react'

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
  gridSize,
  keyboardPath,
  minusPath,
  personPath,
  plusPath,
  searchPath,
} from '@kanso-labs/kanso-ui-core/glyphs'
import * as stylex from '@stylexjs/stylex'

import { mergeStyles } from '../styles/merge'
import { glyphStyles } from './styles'

// The glyphs the library's own controls draw: the check and the dash a
// checkbox shows, the plus and minus a number field's steppers show, and
// the magnifier and cross a search field shows, and the check, cross and
// minus a large status mark holds for done, missed and skipped. Inline SVG in
// `currentColor`, sized by whatever renders them, and private to the
// library — a call site with icons of its own passes them to IconButton and
// the slots that take a node, which is why nothing here is exported from
// the package.
//
// The paths are @kanso-labs/kanso-ui-core's, the ones react-native-kanso-ui
// draws too: the check, the horizontal rule, the plus, the search, the close,
// the right and down chevrons, the two sort arrows, the back arrow, the
// drop-down arrow, the calendar, the schedule clock, the keyboard, the person,
// and the filled error and check circles. The package is a devDependency, so
// the build writes them into dist. Five are drawn here instead, the filled
// info circle and the filled warning triangle an inline alert draws, the
// pause a progress ring draws, the drag indicator and swap arrows a
// reorderable list draws, and the open and struck-through eye a text field's
// password toggle draws, until kanso-ui-core carries them — see
// `INFO_PATH`, `WARNING_PATH`, `PAUSE_PATH`, `DRAG_INDICATOR_PATH`,
// `SWAP_VERT_PATH`, `VISIBILITY_PATH` and `VISIBILITY_OFF_PATH`. They are
// Material Symbols on their 24-unit grid, which is what the checkbox page
// draws at 18dp, the icon buttons page at 20 and the search, menus, date
// picker and time picker pages at 24 — the date picker's menu buttons draw
// their arrow at 18, a split button's menu button its chevron at between 22
// and 50, and a meter its two circles at 18.

type GlyphProps = Omit<SVGProps<SVGSVGElement>, 'children' | 'viewBox'>

// What a search view's back button draws, pointing at the page it returns
// to. It says "back" rather than "to the left", so whatever renders it
// mirrors it under a right-to-left writing mode, as ChevronEndGlyph's
// renderers do.
function ArrowBackGlyph(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d={arrowBackPath} />
    </Glyph>
  )
}

// Which way a sorted column is ordered. Up is ascending and down is
// descending, which is the direction the data tables page puts beside a
// column header's name. Neither mirrors under a right-to-left writing mode:
// they say "up" and "down" rather than "onward", and those do not flip.
function ArrowDownwardGlyph(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d={arrowDownwardPath} />
    </Glyph>
  )
}

// What a menu button draws after its label, pointing at the list it opens.
// Down is down in either writing direction, so it does not mirror.
function ArrowDropDownGlyph(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d={arrowDropDownPath} />
    </Glyph>
  )
}

function ArrowUpwardGlyph(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d={arrowUpwardPath} />
    </Glyph>
  )
}

// What the date picker's trigger draws: the calendar a date is picked from.
function CalendarGlyph(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d={calendarPath} />
    </Glyph>
  )
}

// What a meter in the positive tone draws beside its value: a check in a
// filled circle, the same outline as the negative tone's error so the two
// differ by the mark inside rather than by their colour alone.
function CheckCircleGlyph(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d={checkCirclePath} />
    </Glyph>
  )
}

function CheckGlyph(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d={checkPath} />
    </Glyph>
  )
}

// What the time picker's trigger draws, and the button that takes its
// keyboard entry back to the dial: the clock a time is picked from.
function ClockGlyph(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d={clockPath} />
    </Glyph>
  )
}

// What an informing inline alert draws before its words: a lower-case i in
// a filled circle. Drawn here until kanso-ui-core carries the path, as it
// does the rest; it is Material Symbols' filled info on the same grid.
const INFO_PATH =
  'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z'

// What a cautioning inline alert draws before its words: an exclamation mark
// in a filled triangle. Drawn here until kanso-ui-core carries the path, as
// `INFO_PATH` is; Material Symbols' filled warning on the same grid.
const WARNING_PATH = 'M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z'

// What a meter in the negative tone draws beside its value, and a critical
// inline alert before its words: an exclamation mark in a filled circle —
// see `CheckCircleGlyph`.
function ErrorGlyph(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d={errorPath} />
    </Glyph>
  )
}

/**
 * The svg every glyph draws: the 24-unit grid its path is on, the colour it
 * takes from the text around it, and its box. The call site's `className`
 * and `style` are merged with the glyph's own rather than replacing them.
 */
function Glyph({ children, ...props }: GlyphProps & { children: ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      fill="currentColor"
      viewBox={`0 0 ${gridSize} ${gridSize}`}
      {...props}
      {...mergeStyles(stylex.props(glyphStyles.glyph), props)}
    >
      {children}
    </svg>
  )
}

function InfoGlyph(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d={INFO_PATH} />
    </Glyph>
  )
}

// What the time picker's dial draws on the button that switches it to typed
// entry.
function KeyboardGlyph(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d={keyboardPath} />
    </Glyph>
  )
}

// The same rule stands for a partly selected checkbox and for a stepper's
// decrement; the two names say which is meant at the call site.
function MinusGlyph(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d={minusPath} />
    </Glyph>
  )
}

const IndeterminateGlyph = MinusGlyph

// Points down at the menu a split button's second half opens.
function ChevronDownGlyph(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d={chevronDownPath} />
    </Glyph>
  )
}

// Points at the submenu a menu item opens. It says "further in" rather than
// "to the right", so whatever renders it mirrors it under a right-to-left
// writing mode — the glyph itself carries no direction of its own, since a
// transform here would be an inline style.
function ChevronEndGlyph(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d={chevronEndPath} />
    </Glyph>
  )
}

function CloseGlyph(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d={closePath} />
    </Glyph>
  )
}

// What a paused progress ring draws before its word: two upright bars. Drawn
// here until kanso-ui-core carries the path, as the info and warning glyphs
// are; it is Material Symbols' filled pause on the same grid.
const PAUSE_PATH = 'M14 19V5h4v14h-4Zm-8 0V5h4v14H6Z'

function PauseGlyph(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d={PAUSE_PATH} />
    </Glyph>
  )
}

// What a reorderable list's handle draws: six dots in two columns, the grip
// a row is dragged by. Drawn here until kanso-ui-core carries the path, as
// the pause is; Material Symbols' drag indicator on the same grid. It is
// symmetric, so a right-to-left page draws it as it is.
const DRAG_INDICATOR_PATH =
  'M9 20q-.825 0-1.412-.587T7 18t.588-1.412T9 16t1.413.588T11 18t-.587 1.413T9 20m6 0q-.825 0-1.412-.587T13 18t.588-1.412T15 16t1.413.588T17 18t-.587 1.413T15 20m-6-6q-.825 0-1.412-.587T7 12t.588-1.412T9 10t1.413.588T11 12t-.587 1.413T9 14m6 0q-.825 0-1.412-.587T13 12t.588-1.412T15 10t1.413.588T17 12t-.587 1.413T15 14M9 8q-.825 0-1.412-.587T7 6t.588-1.412T9 4t1.413.588T11 6t-.587 1.413T9 8m6 0q-.825 0-1.412-.587T13 6t.588-1.412T15 4t1.413.588T17 6t-.587 1.413T15 8'

function DragIndicatorGlyph(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d={DRAG_INDICATOR_PATH} />
    </Glyph>
  )
}

// What a reorderable list's status line draws while a row moves: an arrow up
// beside an arrow down. Drawn here until kanso-ui-core carries the path;
// Material Symbols' swap vert on the same grid. Up and down do not flip, so
// it does not mirror.
const SWAP_VERT_PATH =
  'M8 13V5.825L5.425 8.4L4 7l5-5l5 5l-1.425 1.4L10 5.825V13zm7 9l-5-5l1.425-1.4L14 18.175V11h2v7.175l2.575-2.575L20 17z'

// What an avatar with no name to take initials from draws: Material Design's
// anonymous person, a head over shoulders.
function PersonGlyph(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d={personPath} />
    </Glyph>
  )
}

function PlusGlyph(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d={plusPath} />
    </Glyph>
  )
}

function SearchGlyph(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d={searchPath} />
    </Glyph>
  )
}

function SwapVertGlyph(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d={SWAP_VERT_PATH} />
    </Glyph>
  )
}

// What a text field's password toggle draws while the password shows: the
// open eye, Material Symbols' `visibility`. Neither eye mirrors under a
// right-to-left writing mode; the stroke through the closed one is the
// symbol's own, as Material Symbols draws it in either direction.
const VISIBILITY_PATH =
  'M12 16q1.875 0 3.188-1.312T16.5 11.5t-1.312-3.187T12 7T8.813 8.313T7.5 11.5t1.313 3.188T12 16m0-1.8q-1.125 0-1.912-.788T9.3 11.5t.788-1.912T12 8.8t1.913.788t.787 1.912t-.787 1.913T12 14.2m0 4.8q-3.65 0-6.65-2.037T1 11.5q1.35-3.425 4.35-5.462T12 4t6.65 2.038T23 11.5q-1.35 3.425-4.35 5.463T12 19m0-2q2.825 0 5.188-1.487T20.8 11.5q-1.25-2.525-3.613-4.012T12 6T6.813 7.488T3.2 11.5q1.25 2.525 3.613 4.013T12 17'

function VisibilityGlyph(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d={VISIBILITY_PATH} />
    </Glyph>
  )
}

// What the same toggle draws while the password is hidden: the eye struck
// through, Material Symbols' `visibility_off`.
const VISIBILITY_OFF_PATH =
  'm16.1 13.3l-1.45-1.45q.225-1.175-.675-2.2t-2.325-.8L10.2 7.4q.425-.2.863-.3T12 7q1.875 0 3.188 1.313T16.5 11.5q0 .5-.1.938t-.3.862m3.2 3.15l-1.45-1.4q.95-.725 1.688-1.587T20.8 11.5q-1.25-2.525-3.588-4.012T12 6q-.725 0-1.425.1T9.2 6.4L7.65 4.85q1.025-.425 2.1-.638T12 4q3.775 0 6.725 2.087T23 11.5q-.575 1.475-1.513 2.738T19.3 16.45m.5 6.15l-4.2-4.15q-.875.275-1.762.413T12 19q-3.775 0-6.725-2.087T1 11.5q.525-1.325 1.325-2.463T4.15 7L1.4 4.2l1.4-1.4l18.4 18.4zM5.55 8.4q-.725.65-1.325 1.425T3.2 11.5q1.25 2.525 3.588 4.013T12 17q.5 0 .975-.062t.975-.138l-.9-.95q-.275.075-.525.113T12 16q-1.875 0-3.187-1.312T7.5 11.5q0-.275.038-.525t.112-.525zm4.2 4.2'

function VisibilityOffGlyph(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d={VISIBILITY_OFF_PATH} />
    </Glyph>
  )
}

function WarningGlyph(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d={WARNING_PATH} />
    </Glyph>
  )
}

export {
  ArrowBackGlyph,
  ArrowDownwardGlyph,
  ArrowDropDownGlyph,
  ArrowUpwardGlyph,
  CalendarGlyph,
  CheckCircleGlyph,
  CheckGlyph,
  ChevronDownGlyph,
  ChevronEndGlyph,
  ClockGlyph,
  CloseGlyph,
  DragIndicatorGlyph,
  ErrorGlyph,
  IndeterminateGlyph,
  InfoGlyph,
  KeyboardGlyph,
  MinusGlyph,
  PauseGlyph,
  PersonGlyph,
  PlusGlyph,
  SearchGlyph,
  SwapVertGlyph,
  VisibilityGlyph,
  VisibilityOffGlyph,
  WarningGlyph,
}
