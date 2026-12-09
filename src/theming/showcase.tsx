// The page every story under Theming renders. Those files hold a scheme and
// nothing else — a title, the global that pins the toolbar to it, and the name
// this page reads its own header from — so anything that differs between two
// of them on screen can only be a token one of the schemes moved.
//
// One section per component, named after the component, under the design
// system's groups in the order the Storybook sidebar gives them — the groups
// in src/story-groups.ts — and by name within a group, so a component sits
// under the same heading here as in the sidebar. A section is written as
// `Section`, which draws the rule that divides it from the one above along
// with its headline, and a new component is a new `Section` in its
// alphabetical place under its group's `GroupHeading`.
//
// The bar at the top is AppBar's own entry rather than page chrome the list
// leaves out: its headline is the page's only <h1>, so a second one below
// would be a second first-level heading. Container, Form and Stack appear the
// same way, each in its place in the list, drawn around the dashed boxes the
// layouts use since none of the three paints anything itself.
//
// The slots on AppBar, ListItem, ListDetail and SupportingPane all take nodes,
// so passing JSX to them is those components' API rather than a misuse of it —
// the same reason list-item/index.stories.tsx turns this off. react-perf guards
// against a fresh element identity defeating memoization, which the React
// Compiler this repo builds with already handles.
// oxlint-disable react-perf/jsx-no-jsx-as-prop

import type { DemoThemeName } from '@kanso-labs/kanso-ui-core/themes'
import type { ReactNode } from 'react'

import { demoThemes } from '@kanso-labs/kanso-ui-core/themes'
import * as stylex from '@stylexjs/stylex'
import { createContext, Fragment, useContext } from 'react'
import { TokenFieldValue } from 'react-aria-components'

import type { ComponentGroup } from '../story-groups'

import AppBar from '../components/app-bar'
import Autocomplete from '../components/autocomplete'
import Avatar from '../components/avatar'
import Badge from '../components/badge'
import BarChart from '../components/bar-chart'
import Breadcrumbs from '../components/breadcrumbs'
import Button from '../components/button'
import ButtonGroup from '../components/button-group'
import Calendar from '../components/calendar'
import Card from '../components/card'
import Carousel from '../components/carousel'
import Checkbox from '../components/checkbox'
import CheckboxGroup from '../components/checkbox-group'
import Chip from '../components/chip'
import ChipGroup from '../components/chip-group'
import Code from '../components/code'
import ColorArea from '../components/color-area'
import ColorField from '../components/color-field'
import ColorPicker from '../components/color-picker'
import ColorSlider from '../components/color-slider'
import ColorSwatch from '../components/color-swatch'
import ColorSwatchPicker from '../components/color-swatch-picker'
import ColorWheel from '../components/color-wheel'
import ComboBox from '../components/combo-box'
import Container from '../components/container'
import CopyField from '../components/copy-field'
import Currency from '../components/currency'
import DateField from '../components/date-field'
import DatePicker from '../components/date-picker'
import DateRangePicker from '../components/date-range-picker'
import Dialog from '../components/dialog'
import Disclosure from '../components/disclosure'
import DisclosureGroup from '../components/disclosure-group'
import Divider from '../components/divider'
import DropZone, { FileTrigger } from '../components/drop-zone'
import EmptyState from '../components/empty-state'
import Fab from '../components/fab'
import FabMenu from '../components/fab-menu'
import Feed from '../components/feed'
import Figure from '../components/figure'
import Form from '../components/form'
import GlyphPicker from '../components/glyph-picker'
import Highlight from '../components/highlight'
import IconButton from '../components/icon-button'
import InlineAlert from '../components/inline-alert'
import KeyValueList from '../components/key-value-list'
import Keycap from '../components/keycap'
import Link from '../components/link'
import List from '../components/list'
import ListBox from '../components/list-box'
import ListDetail from '../components/list-detail'
import ListItem from '../components/list-item'
import LoadingIndicator from '../components/loading-indicator'
import Menu from '../components/menu'
import Meter from '../components/meter'
import NavigationBar from '../components/navigation-bar'
import NavigationPane from '../components/navigation-pane'
import NavigationRail from '../components/navigation-rail'
import NavigationTree from '../components/navigation-tree'
import NumberField from '../components/number-field'
import Popover from '../components/popover'
import ProductIcon from '../components/product-icon'
import ProgressIndicator from '../components/progress-indicator'
import ProgressRing from '../components/progress-ring'
import RadioGroup, { Radio } from '../components/radio-group'
import RangeCalendar from '../components/range-calendar'
import ReorderableList from '../components/reorderable-list'
import SearchField from '../components/search-field'
import SearchView from '../components/search-view'
import SegmentedControl from '../components/segmented-control'
import Select from '../components/select'
import Sheet from '../components/sheet'
import Skeleton from '../components/skeleton'
import Slider from '../components/slider'
import Snackbar from '../components/snackbar'
import SplitButton from '../components/split-button'
import SpotlightCard from '../components/spotlight-card'
import Stack from '../components/stack'
import StatusMark from '../components/status-mark'
import StepList from '../components/step-list'
import SupportingPane from '../components/supporting-pane'
import Switch from '../components/switch'
import Table from '../components/table'
import Tabs from '../components/tabs'
import Tag from '../components/tag'
import Text from '../components/text'
import TextArea from '../components/text-area'
import TextField from '../components/text-field'
import TimeField from '../components/time-field'
import TimePicker from '../components/time-picker'
import Timeline from '../components/timeline'
import TokenField from '../components/token-field'
import Toolbar from '../components/toolbar'
import Tooltip from '../components/tooltip'
import Tree from '../components/tree'
import { CalendarDate, Time } from '../date'
import { SearchGlyph } from '../glyphs'
import { COMPONENT_GROUP, COMPONENT_GROUPS } from '../story-groups'
import { colors, radii, spacing } from '../tokens/design.tokens.stylex'

// See src/getting-started.stories.tsx for why the page is built from the
// library's own components, why its sections are divided by a rule, and why
// the headings go through Text's `render`. The bar supplies the <h1>, the
// scheme's name and each group an <h2>, and each component's section an <h3>.
// oxlint-disable-next-line jsx-a11y/heading-has-content -- filled by useRender
const HEADING_2 = <h2 />
// oxlint-disable-next-line jsx-a11y/heading-has-content -- filled by useRender
const HEADING_3 = <h3 />
const PARAGRAPH = <p />

// The ButtonGroup section's selection. Hoisted so it is one stable array per
// render, which is what react-perf's jsx-no-new-array-as-prop is after.
const FIRST_KEY = ['first']

// The measure the page runs at, and the gutter Container pads it with. The bar
// is told both so its row lines up with the content beneath it rather than
// starting at Material Design's own margin — see app-bar/index.stories.tsx.
const PAGE_GUTTER = spacing.xl
const PAGE_MEASURE = '1040px'

// The page draws the icons it needs, sized in `em` so each follows the font
// size its control sets.
function ArrowDropDownIcon() {
  return (
    <svg
      aria-hidden="true"
      fill="currentColor"
      height="1em"
      viewBox="0 0 24 24"
      width="1em"
    >
      <path d="M7 10l5 5 5-5z" />
    </svg>
  )
}

function CircleIcon() {
  return (
    <svg
      aria-hidden="true"
      fill="currentColor"
      height="1em"
      viewBox="0 0 24 24"
      width="1em"
    >
      <circle cx="12" cy="12" r="6" />
    </svg>
  )
}

function CloseIcon() {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      height="1em"
      stroke="currentColor"
      strokeLinecap="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
      width="1em"
    >
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  )
}

// Material Symbols' cloud_upload, the dashed tag's glyph for not sent.
function CloudUploadIcon() {
  return (
    <svg
      aria-hidden="true"
      fill="currentColor"
      height="1em"
      viewBox="0 -960 960 960"
      width="1em"
    >
      <path d="M260-160q-91 0-155.5-63T40-377q0-78 47-139t123-78q25-92 100-149t170-57q117 0 198.5 81.5T760-520q69 8 114.5 59.5T920-340q0 75-52.5 127.5T740-160H520q-33 0-56.5-23.5T440-240v-206l-64 62-56-56 160-160 160 160-56 56-64-62v206h220q42 0 71-29t29-71q0-42-29-71t-71-29h-60v-80q0-83-58.5-141.5T480-720q-83 0-141.5 58.5T280-520h-20q-58 0-99 41t-41 99q0 58 41 99t99 41h100v80H260Zm220-280Z" />
    </svg>
  )
}

function MenuIcon() {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      height="1em"
      stroke="currentColor"
      strokeLinecap="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
      width="1em"
    >
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  )
}

function MoreIcon() {
  return (
    <svg
      aria-hidden="true"
      fill="currentColor"
      height="1em"
      viewBox="0 0 24 24"
      width="1em"
    >
      <circle cx="12" cy="5" r="2" />
      <circle cx="12" cy="12" r="2" />
      <circle cx="12" cy="19" r="2" />
    </svg>
  )
}

function PlusIcon() {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      height="1em"
      stroke="currentColor"
      strokeLinecap="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
      width="1em"
    >
      <path d="M12 5v14M5 12h14" />
    </svg>
  )
}

// Hoisted for the same reason the heading template is: `render` takes an
// element, and react-perf rejects one built inline on every render.

const styles = stylex.create({
  // Sized in `em`, so a glyph takes the slot's own size.
  // SearchField caps its bar at the 720px its spec gives a search bar, while
  // the list box under it takes whatever width it is handed — so at the page's
  // own measure the two drew at different widths. A measure under that cap is
  // what makes the pair agree, and the card around them is what gives the
  // list an edge to sit inside rather than floating on the page.
  autocomplete: {
    inlineSize: '360px',
    maxInlineSize: '100%',
  },
  // What a carousel item holds here: a block of a container role, its label
  // at the bottom, standing in for the image an item usually is.
  carouselTile: {
    alignItems: 'flex-end',
    blockSize: '160px',
    boxSizing: 'border-box',
    display: 'flex',
    padding: spacing.lg,
    whiteSpace: 'nowrap',
  },
  glyph: {
    blockSize: '1em',
    inlineSize: '1em',
  },
  // Bottom-aligned so a row of mixed heights still sits on one line, and
  // wrapping so a set too wide for the measure runs onto a second row rather
  // than making the page scroll sideways.
  inline: {
    alignItems: 'flex-end',
    display: 'flex',
    flexWrap: 'wrap',
    gap: spacing.lg,
  },
  intro: {
    display: 'flex',
    flexDirection: 'column',
    gap: spacing.xxs,
  },
  page: {
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    gap: spacing.xl,
    paddingBlockEnd: spacing.xxxl,
  },
  panel: {
    paddingBlockStart: spacing.md,
  },
  // A dashed outline on each pane, so the tracks the layout components lay
  // down are legible in a snapshot. Neither paints anything itself.
  paneOutline: {
    borderColor: colors.outlineVariant,
    borderRadius: radii.md,
    borderStyle: 'dashed',
    borderWidth: '1px',
    boxSizing: 'border-box',
    padding: spacing.md,
  },
  // Two rails side by side, as tall as a short window. Together they are
  // wider than a phone's column, 96dp collapsed beside an expanded rail of at
  // least 220, so the pair scrolls inside the section there rather than
  // widening the page and scrolling every Theming page sideways.
  rails: {
    blockSize: '320px',
    display: 'flex',
    gap: spacing.lg,
    overflowX: 'auto',
  },
  row: {
    alignItems: 'center',
    display: 'flex',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  section: {
    display: 'flex',
    flexDirection: 'column',
    gap: spacing.lg,
  },
  // Kanso draws the spotlight card at most 400px wide.
  spotlight: {
    maxInlineSize: '400px',
  },
  // The plane takes the width it is given, so the page has to give it one.
  swatchPlane: {
    inlineSize: '200px',
  },
  // Room above the trigger for the tooltip the page holds open over it, so
  // the bubble sits in clear space rather than over the section's
  // description. Above rather than beside or below, because React Aria
  // places a tooltip against the visible part of the window: this far down
  // the page, one asked to open below flips above it, and one asked to open
  // beside it is pulled up into the window, away from its trigger.
  tooltipRow: {
    paddingBlockStart: spacing.xxl,
  },
})

// The container pairs, in turn, so neighbouring carousel items read apart.
const carouselTones = stylex.create({
  primary: {
    backgroundColor: colors.primaryContainer,
    color: colors.onPrimaryContainer,
  },
  secondary: {
    backgroundColor: colors.secondaryContainer,
    color: colors.onSecondaryContainer,
  },
  tertiary: {
    backgroundColor: colors.tertiaryContainer,
    color: colors.onTertiaryContainer,
  },
})

const CAROUSEL_TONES = [
  carouselTones.primary,
  carouselTones.secondary,
  carouselTones.tertiary,
]

const CAROUSEL_LABELS = [
  'First item',
  'Second item',
  'Third item',
  'Fourth item',
  'Fifth item',
]

const AVATAR_TONES = ['neutral', 'ink', 'accent'] as const

const PRODUCT_ICON_TONES = [
  'primary',
  'secondary',
  'tertiary',
  'positive',
  'negative',
] as const

// The bar chart's series and goal: plain sequence numbers, the last item the
// current one, and three that met the goal.
const SHOWCASE_SERIES = [
  { label: '01', value: 0 },
  { label: '02', value: 4 },
  { label: '03', value: 5 },
  { label: '04', value: 3 },
  { label: '05', value: 4 },
  { label: '06', value: 2 },
  { isCurrent: true, label: '07', value: 3 },
]

const SHOWCASE_GOAL = { label: 'Goal', metLabel: 'Goal met', value: 4 }

// The key/value list's pairs: a word, a figure in sequence numbers, and a
// value with a tag after it.
const SHOWCASE_PAIRS = [
  { label: 'First item', value: 'Supporting line' },
  { isFigure: true, label: 'Second item', value: '01' },
  {
    label: 'Third item',
    tag: <Tag tone="caution">Label</Tag>,
    value: 'Supporting line',
  },
  { copyValue: '01', isFigure: true, label: 'Fourth item', value: '01' },
]

// The inline alert's action, which the page shows rather than runs.
const SHOWCASE_RETRY = { label: 'Try again' }

const TAG_TONES = [
  'neutral',
  'accent',
  'accent-soft',
  'positive',
  'caution',
  'negative',
  'critical',
] as const

// A different word for each tone, so the words, not the colour, tell them
// apart, as Kanso's Badge page asks.
const TAG_WORDS = {
  accent: 'Now',
  'accent-soft': 'Next',
  caution: 'Late',
  critical: 'Not saved',
  negative: 'Over limit',
  neutral: 'Label',
  positive: 'Done',
} as const satisfies Record<(typeof TAG_TONES)[number], string>
// Hoisted so it is one stable array per render, which is what react-perf's
// no-new-array-as-prop is after.
// One queue for the page. A snackbar has no trigger of its own, so the page
// carries a button that shows one — the same shape Dialog and Sheet take
// here, where what the snapshot pins is the trigger rather than the surface.
const SHOWCASE_MESSAGES = new Snackbar.Queue()

// Built by a call rather than written inline at the prop, which is what
// react-perf's no-new-function-as-prop is after.
// The page shows what a removable chip looks like rather than what removing
// one does, so nothing is removed.
function showcaseRemove() {}

function showSnackbar() {
  SHOWCASE_MESSAGES.add('First item saved', {
    action: { label: 'Undo', onPress: () => {} },
  })
}

const SHOWCASE_OPTIONS = (
  <>
    <ListBox.Item id="first">First item</ListBox.Item>
    <ListBox.Item id="second">Second item</ListBox.Item>
    <ListBox.Item id="third">Third item</ListBox.Item>
  </>
)

const SHOWCASE_TOKENS = new TokenFieldValue([
  { text: 'First item', type: 'token' },
  { text: ' and ', type: 'text' },
  { text: 'Second item', type: 'token' },
])

const SHOWCASE_SELECTION = ['second']

// Three rows for the ReorderableList section. The page holds still, so the
// list's moves go nowhere.
const SHOWCASE_ROWS = [
  { id: 'first', label: 'First item' },
  { id: 'second', label: 'Second item' },
  { id: 'third', label: 'Third item' },
]

const IGNORE_MOVE = () => undefined

// A range for the Slider section, so its accent runs between two thumbs.
const RANGE = [20, 60]
const RANGE_LABELS = ['Start', 'End']
// A palette that is the scheme's own roles rather than five fixed hexes
// would show nothing: a swatch's colour is its content, so these stay
// literal on purpose, and the chequer behind the transparent one is what
// follows the theme.
const SHOWCASE_SWATCHES = ['#6750A4', '#625B71', '#7D5260', '#386A20']
const SHOWCASE_TRANSPARENT = 'hsla(200, 100%, 50%, 0.4)'
// Hoisted, which is what react-perf's no-jsx-as-prop is after.
const SHOWCASE_FIELD_SWATCH = <ColorSwatch color={SHOWCASE_SWATCHES[0]} />

const CARD_VARIANTS = ['elevated', 'outlined'] as const

const ICON_BUTTON_VARIANTS = [
  'standard',
  'outlined',
  'tonal',
  'filled',
] as const
const ICON_BUTTON_SIZES = ['xs', 'md', 'lg'] as const

// The empty state's one button. It does nothing, since the page shows what a
// scheme reaches rather than what pressing it would do.
const EMPTY_STATE_ACTION = { label: 'Label', onPress: () => {} }

// A meter on a scale of its own, its value written in units in the locale's
// own figures.
const METER_BYTES = {
  notation: 'compact',
  style: 'unit',
  unit: 'gigabyte',
} as const

const ROWS = [
  { amount: 1240.5, name: 'Ada Lovelace', tone: 'ink' },
  { amount: -86.2, name: 'Grace Hopper', tone: 'neutral' },
  { amount: 0, name: 'Alan Turing', tone: 'neutral' },
] as const

// The table keys its rows by name rather than by position, so its selected
// row is named rather than taken from the list the other collections use.
const SHOWCASE_TABLE_SELECTION = [ROWS[1].name]

// A fixed date, so every scheme's snapshot reads the same whenever it is
// taken.
const SHOWCASE_DATE = new CalendarDate(2026, 9, 15)
const SHOWCASE_TIME = new Time(9, 30)
// A timeline's now and its rows, fixed so every scheme draws the same day.
const SHOWCASE_NOW = new Date(2026, 8, 8, 14, 15)
const SHOWCASE_EARLIER = new Date(2026, 8, 8, 9, 10)
const SHOWCASE_LATE = new Date(2026, 8, 8, 11, 20)
const SHOWCASE_NEXT = new Date(2026, 8, 8, 15, 0)
// Two kinds of mark on the calendar, told apart by shape: dashes in the
// caution role, and a dot in the calendar's quieter text role, one of them
// on the chosen day.
const SHOWCASE_MARKER_KINDS = {
  late: { label: 'Was due', shape: 'dashes', tone: 'caution' },
  session: { label: 'Session', shape: 'dot' },
} as const
const SHOWCASE_MARKERS = [
  { date: new CalendarDate(2026, 9, 3), kind: 'late' },
  { date: new CalendarDate(2026, 9, 15), kind: 'session' },
  { date: new CalendarDate(2026, 9, 22), kind: 'session' },
]
const SHOWCASE_RANGE = {
  end: new CalendarDate(2026, 9, 15),
  start: new CalendarDate(2026, 9, 8),
}

const TABS = ['First item', 'Second item', 'Third item'] as const

type GroupHeadingProps = {
  /** The group the sections after it belong to, which is all it says. */
  title: ComponentGroup
}

type PlaceholderProps = {
  /** The line the box holds, which is the only thing it draws. */
  children: ReactNode
}

type SectionProps = {
  /**
   * What the section shows: the component, in the states worth looking at.
   * AppBar is the one entry without it, since the bar it would draw is the
   * one already at the top of the page.
   */
  children?: ReactNode
  /** The sentence under the headline, saying what a scheme reaches here. */
  description: string
  /** The component's own name, which is all the headline is. */
  title: string
}

type ShowcaseHalf = 'first' | 'second'

type ShowcaseProps = {
  /**
   * Which half of the sections the page draws, or all of them when left out.
   * Chromatic caps a snapshot at 25 million pixels, which the whole page has
   * reached at the width it captures, so it snapshots the page as two halves
   * instead — see `SECOND_HALF_FROM`.
   */
  half?: ShowcaseHalf
  /**
   * Which scheme the page names — the same one its story pins the toolbar
   * to. `dark` is the library's own dark theme, which the accessibility
   * check renders the page in; see `dark.stories.tsx`. `violet-light` and
   * `violet-dark` are the sample product colour over the library's two
   * schemes; see `violet.stories.tsx`.
   */
  name: 'dark' | 'violet-dark' | 'violet-light' | DemoThemeName
}

// The group the second half starts at: a section in a group before it is in
// the first. Split by group rather than by count so a component added to the
// page lands in the same half as its neighbours and a group is never cut in
// two, and at Content because that is about halfway down the page, leaving
// each half room to nearly double before it reaches the cap again.
const SECOND_HALF_FROM: ComponentGroup = 'Content'

// The half a group's sections are drawn in.
function halfOf(group: ComponentGroup | undefined): ShowcaseHalf {
  return group !== undefined &&
    COMPONENT_GROUPS.indexOf(group) < COMPONENT_GROUPS.indexOf(SECOND_HALF_FROM)
    ? 'first'
    : 'second'
}

// The half the page is drawing, read by each section rather than passed to
// it, so the page stays a plain list of sections.
const HalfContext = createContext<ShowcaseHalf | undefined>(undefined)

// What the page says about the library's own themes, which are no demo
// schemes and so have no entry beside them.
const LIBRARY_THEMES = {
  dark: {
    description:
      "The library's own dark theme: the default tokens' dark half, with nothing overridden.",
    label: 'Dark',
  },
  'violet-dark': {
    description:
      "A sample product colour over the library's dark scheme: a violet, built with defineProductTheme, takes the accent and every role that follows it, with nothing overridden.",
    label: 'Violet dark',
  },
  'violet-light': {
    description:
      "A sample product colour over the library's light scheme: a violet, built with defineProductTheme, takes the accent and every role that follows it, with nothing overridden.",
    label: 'Violet light',
  },
}

function DetailPane() {
  return (
    <div {...stylex.props(styles.paneOutline)}>
      <Stack gap="sm">
        <Text variant="titleMedium">Headline</Text>
        <Text tone="muted" variant="bodyMedium">
          The detail pane takes the flexible track, so it absorbs whatever the
          list does not.
        </Text>
      </Stack>
    </div>
  )
}

// The heading a group's sections follow, drawn in the half its sections are.
// A plain heading rather than a wrapper around them, so the page stays the
// flat list of sections it was and a section is still one element.
function GroupHeading({ title }: GroupHeadingProps) {
  const half = useContext(HalfContext)

  if (half !== undefined && half !== halfOf(title)) {
    return null
  }

  return (
    <Text render={HEADING_2} variant="headlineSmall">
      {title}
    </Text>
  )
}

function ListPane() {
  return (
    <Card padding="none" variant="outlined">
      {TABS.map((label, index) => (
        <div key={label}>
          {index === 0 ? null : <Divider />}
          <ListItem interactive supporting="Supporting line">
            {label}
          </ListItem>
        </div>
      ))}
    </Card>
  )
}

function MainContent() {
  return (
    <div {...stylex.props(styles.paneOutline)}>
      <Stack gap="sm">
        <Text variant="titleMedium">Headline</Text>
        <Text tone="muted" variant="bodyMedium">
          The main pane takes what the supporting pane leaves from expanded up,
          and the whole of the width below that.
        </Text>
      </Stack>
    </div>
  )
}

// The box the components that paint nothing are drawn around, so the tracks
// they lay down are legible in a snapshot. The outline is the page's own.
function Placeholder({ children }: PlaceholderProps) {
  return (
    <div {...stylex.props(styles.paneOutline)}>
      <Text tone="muted" variant="bodyMedium">
        {children}
      </Text>
    </div>
  )
}

// One component's entry. The rule is drawn here rather than written between
// two sections at the call site, so a section is one element and the page is
// the list of them.
function Section({ children, description, title }: SectionProps) {
  const half = useContext(HalfContext)
  if (half !== undefined && half !== halfOf(COMPONENT_GROUP[title])) {
    return null
  }

  return (
    <section {...stylex.props(styles.section)}>
      <Divider />
      <div {...stylex.props(styles.intro)}>
        <Text render={HEADING_3} variant="titleLarge">
          {title}
        </Text>
        <Text render={PARAGRAPH} tone="muted" variant="bodyMedium">
          {description}
        </Text>
      </div>
      {children}
    </section>
  )
}

/**
 * One page, rendered identically by every story under Theming. Only the theme
 * around it changes, so anything that differs between two of them is something
 * a token moved.
 */
function Showcase({ half, name }: ShowcaseProps) {
  return (
    <HalfContext value={half}>
      <ShowcasePage name={name} />
    </HalfContext>
  )
}

// The page itself, apart from `Showcase` so the half it draws reaches every
// section through context while the page stays a plain list of them.
function ShowcasePage({ name }: Pick<ShowcaseProps, 'name'>) {
  const { description, label } =
    name === 'dark' || name === 'violet-dark' || name === 'violet-light'
      ? LIBRARY_THEMES[name]
      : demoThemes[name]

  return (
    <div {...stylex.props(styles.page)}>
      <AppBar
        contentInset={PAGE_GUTTER}
        contentMaxInlineSize={PAGE_MEASURE}
        headline="Headline"
        leading={
          <IconButton aria-label="Menu">
            <MenuIcon />
          </IconButton>
        }
        size="md"
        subtitle="Supporting line"
        trailing={
          <IconButton aria-label="More">
            <MoreIcon />
          </IconButton>
        }
      />

      <Container maxInlineSize={PAGE_MEASURE}>
        <Stack gap="xl">
          <div {...stylex.props(styles.intro)}>
            <Text render={HEADING_2} variant="headlineSmall">
              {label}
            </Text>
            <Text render={PARAGRAPH} tone="muted" variant="bodyLarge">
              {description}
            </Text>
          </div>

          <GroupHeading title="Actions" />

          <Section
            description="Every variant reads its container off one of Kanso's roles, ink for the filled button and the accent for the accent and text ones, so a scheme that sets those moves all of them at once, and an unavailable one draws its dashed edge in the outline role and its label and reason in ink-muted. The pill, a square button's corner and a selected toggle's traded shape are Kanso's radius steps, and the lifted surface Kanso's shadow, which a scheme reaches through the --kui-radius-kanso-* and --kui-shadow-kanso-* properties rather than the Material Design scales."
            title="Button"
          >
            <div {...stylex.props(styles.row)}>
              <Button>Label</Button>
              <Button variant="accent">Label</Button>
              <Button variant="tonal">Label</Button>
              <Button variant="outlined">Label</Button>
              <Button variant="text">Label</Button>
              <Button variant="critical">Label</Button>
              <Button shape="square" variant="tonal">
                Label
              </Button>
              <Button defaultSelected variant="filled">
                Label
              </Button>
              <Button defaultSelected variant="tonal">
                Label
              </Button>
              <Button isDisabled>Label</Button>
              <Button isPending>Label</Button>
              <Button unavailableReason="Supporting line">Label</Button>
            </div>
          </Section>

          <Section
            description="A group draws nothing of its own: what a scheme reaches is the space between its buttons off Kanso's spacing steps, and the buttons' containers and corners, Kanso's radius steps, which a connected group tightens where its buttons meet."
            title="ButtonGroup"
          >
            <div {...stylex.props(styles.row)}>
              <ButtonGroup aria-label="Label">
                <Button variant="filled">First item</Button>
                <Button variant="tonal">Second item</Button>
              </ButtonGroup>
              <ButtonGroup
                aria-label="Label"
                defaultSelectedKeys={FIRST_KEY}
                selectionMode="single"
                variant="connected"
              >
                <Button id="first" variant="outlined">
                  First item
                </Button>
                <Button id="second" variant="outlined">
                  Second item
                </Button>
              </ButtonGroup>
            </div>
          </Section>

          <Section
            description="Each tone reads its container off one of Kanso's roles, ink or the product's accent, and its corner, its lift and the extended form's label off Kanso's radius, shadow and type steps, the --kui-radius-kanso-*, --kui-shadow-kanso-* and t-* properties."
            title="Fab"
          >
            <div {...stylex.props(styles.row)}>
              <Fab aria-label="Label">
                <PlusIcon />
              </Fab>
              <Fab aria-label="Label" tone="accent">
                <PlusIcon />
              </Fab>
              <Fab label="Label" variant="tonal">
                <PlusIcon />
              </Fab>
            </div>
          </Section>

          <Section
            description="Closed, the menu is a FAB in the tone a scheme sets; open, its close button keeps the tone and its actions float on the surface, or on the accent's soft fill."
            title="FabMenu"
          >
            <div {...stylex.props(styles.row)}>
              <FabMenu aria-label="Label" icon={<PlusIcon />}>
                <FabMenu.Item id="first">First item</FabMenu.Item>
                <FabMenu.Item id="second">Second item</FabMenu.Item>
              </FabMenu>
              <FabMenu aria-label="Label" icon={<PlusIcon />} tone="accent">
                <FabMenu.Item id="first">First item</FabMenu.Item>
                <FabMenu.Item id="second">Second item</FabMenu.Item>
              </FabMenu>
            </div>
          </Section>

          <Section
            description="The button's variants again at the icon's own size, then disabled, then unavailable inside a dashed ring in the outline role, then each as a toggle off and on, then the three sizes on. A toggle that is on keeps its variant: it fills ink, turns its ring ink, or lifts to the surface inside an ink edge, and rests at a corner off Kanso's radius steps."
            title="IconButton"
          >
            <Stack gap="sm">
              <div {...stylex.props(styles.row)}>
                {ICON_BUTTON_VARIANTS.map((variant) => (
                  <IconButton aria-label="Add" key={variant} variant={variant}>
                    <PlusIcon />
                  </IconButton>
                ))}
                <IconButton aria-label="Add" isDisabled variant="filled">
                  <PlusIcon />
                </IconButton>
                <IconButton
                  aria-label="Add"
                  defaultSelected
                  isDisabled
                  variant="outlined"
                >
                  <PlusIcon />
                </IconButton>
                <IconButton
                  aria-label="Add"
                  unavailableReason="Supporting line"
                >
                  <PlusIcon />
                </IconButton>
              </div>
              <div {...stylex.props(styles.row)}>
                {ICON_BUTTON_VARIANTS.map((variant) => (
                  <Fragment key={variant}>
                    <IconButton
                      aria-label="Add"
                      defaultSelected={false}
                      variant={variant}
                    >
                      <PlusIcon />
                    </IconButton>
                    <IconButton
                      aria-label="Add"
                      defaultSelected
                      variant={variant}
                    >
                      <PlusIcon />
                    </IconButton>
                  </Fragment>
                ))}
              </div>
              <div {...stylex.props(styles.row)}>
                {ICON_BUTTON_SIZES.map((size) => (
                  <IconButton
                    aria-label="Add"
                    defaultSelected
                    key={size}
                    size={size}
                    variant="tonal"
                  >
                    <PlusIcon />
                  </IconButton>
                ))}
              </div>
            </Stack>
          </Section>

          <Section
            description="The accent role in running text, underlined in its own colour, so a scheme that moves the product's colour moves every link on the page with it."
            title="Link"
          >
            <div {...stylex.props(styles.row)}>
              <Link href="#">Label</Link>
            </div>
          </Section>

          <Section
            description="Both halves read their containers off the variant's Kanso roles, and the tight corner where they meet off Kanso's radius steps."
            title="SplitButton"
          >
            <div {...stylex.props(styles.row)}>
              <SplitButton>
                <SplitButton.Action>Label</SplitButton.Action>
                <SplitButton.Menu aria-label="More options">
                  <Menu.Item id="first">First item</Menu.Item>
                </SplitButton.Menu>
              </SplitButton>
              <SplitButton variant="tonal">
                <SplitButton.Action>Label</SplitButton.Action>
                <SplitButton.Menu aria-label="More options">
                  <Menu.Item id="first">First item</Menu.Item>
                </SplitButton.Menu>
              </SplitButton>
            </div>
          </Section>

          <Section
            description="A row of icon buttons on a surface of its own, with a rule between the ones that belong apart."
            title="Toolbar"
          >
            <div {...stylex.props(styles.row)}>
              <Toolbar aria-label="Label">
                <IconButton aria-label="Add">
                  <PlusIcon />
                </IconButton>
                <IconButton aria-label="Add">
                  <PlusIcon />
                </IconButton>
                <Divider />
                <IconButton aria-label="Close">
                  <CloseIcon />
                </IconButton>
              </Toolbar>
            </div>
          </Section>

          <GroupHeading title="Selection" />

          <Section
            description="The box draws an outline edge on Kanso's surface while empty and fills with ink once marked, with an on-ink tick or dash, so a product's accent never reaches it."
            title="Checkbox"
          >
            <div {...stylex.props(styles.row)}>
              <Checkbox>Label</Checkbox>
              <Checkbox defaultSelected>Label</Checkbox>
              <Checkbox isIndeterminate>Label</Checkbox>
              <Checkbox isDisabled>Label</Checkbox>
            </div>
          </Section>

          <Section
            description="A field label and its supporting text above a column of checkboxes, which is where a scheme's field chrome shows on a control with no box of its own."
            title="CheckboxGroup"
          >
            <CheckboxGroup defaultValue={SHOWCASE_SELECTION} label="Label">
              <Checkbox value="first">First item</Checkbox>
              <Checkbox value="second">Second item</Checkbox>
              <Checkbox isIndeterminate value="third">
                Third item
              </Checkbox>
            </CheckboxGroup>
          </Section>

          <Section
            description="An outlined pill in ink, filled with ink and carrying a check once selected, at the width it has unselected. Its icon and a trailing arrow take the chip's own colour, so a product's accent never reaches it."
            title="Chip"
          >
            <div {...stylex.props(styles.row)}>
              <Chip icon={<CircleIcon />}>First item</Chip>
              <Chip defaultSelected icon={<CircleIcon />}>
                Second item
              </Chip>
              <Chip>Third item</Chip>
              <Chip icon={<CircleIcon />} variant="assist">
                Fourth item
              </Chip>
              <Chip trailingIcon={<ArrowDropDownIcon />}>Fifth item</Chip>
            </div>
          </Section>

          <Section
            description="The same chip under Kanso's legend, selectable and removable, with the remove button taking the chip's own colour."
            title="ChipGroup"
          >
            <ChipGroup
              defaultSelectedKeys={SHOWCASE_SELECTION}
              label="Label"
              onRemove={showcaseRemove}
              selectionMode="multiple"
            >
              <ChipGroup.Chip id="first">First item</ChipGroup.Chip>
              <ChipGroup.Chip id="second">Second item</ChipGroup.Chip>
              <ChipGroup.Chip id="third">Third item</ChipGroup.Chip>
            </ChipGroup>
          </Section>

          <Section
            description="The chosen swatch takes its ring from the primary role, which is the one part of the picker a scheme moves."
            title="ColorSwatchPicker"
          >
            <ColorSwatchPicker
              aria-label="Label"
              defaultValue={SHOWCASE_SWATCHES[0]}
            >
              {SHOWCASE_SWATCHES.map((color) => (
                <ColorSwatchPicker.Item color={color} key={color} />
              ))}
            </ColorSwatchPicker>
          </Section>

          <Section
            description="Glyphs to choose one from, in rows of 48px cells: the chosen one carries an ink ring inside its edge, a disabled one fades, and a focused one takes the focus ring outside it."
            title="GlyphPicker"
          >
            <GlyphPicker aria-label="Glyph" defaultValue="circle">
              <GlyphPicker.Item label="Circle" value="circle">
                <CircleIcon />
              </GlyphPicker.Item>
              <GlyphPicker.Item label="Plus" value="plus">
                <PlusIcon />
              </GlyphPicker.Item>
              <GlyphPicker.Item label="Menu" value="menu">
                <MenuIcon />
              </GlyphPicker.Item>
              <GlyphPicker.Item isDisabled label="More" value="more">
                <MoreIcon />
              </GlyphPicker.Item>
            </GlyphPicker>
          </Section>

          <Section
            description="The same row again with the selected one on primary container, which is the layer every selectable collection here draws from."
            title="ListBox"
          >
            <Card padding="none" variant="outlined">
              <ListBox
                aria-label="Label"
                defaultSelectedKeys={SHOWCASE_SELECTION}
                selectionMode="single"
              >
                <ListBox.Item id="first" supporting="Supporting line">
                  First item
                </ListBox.Item>
                <ListBox.Item id="second" supporting="Supporting line">
                  Second item
                </ListBox.Item>
                <ListBox.Item id="third" supporting="Supporting line">
                  Third item
                </ListBox.Item>
              </ListBox>
            </Card>
          </Section>

          <Section
            description="The ring is the outline role while empty and ink with an ink dot once chosen, as the checkbox's box is. A required group's legend carries the asterisk, and a disabled option, or a disabled group with its choice, fades to ink at 38%."
            title="RadioGroup"
          >
            <div {...stylex.props(styles.inline)}>
              <RadioGroup defaultValue="second" isRequired label="Label">
                <Radio value="first">First item</Radio>
                <Radio value="second">Second item</Radio>
                <Radio isDisabled value="third">
                  Third item
                </Radio>
              </RadioGroup>
              <RadioGroup defaultValue="second" isDisabled label="Label">
                <Radio value="first">First item</Radio>
                <Radio value="second">Second item</Radio>
                <Radio value="third">Third item</Radio>
              </RadioGroup>
            </div>
          </Section>

          <Section
            description="A sunken track for the whole set, with the chosen segment lifted onto Kanso's surface inside an outline edge and its label turned ink and heavier."
            title="SegmentedControl"
          >
            <div {...stylex.props(styles.row)}>
              <SegmentedControl
                aria-label="Label"
                defaultSelectedKeys={SHOWCASE_SELECTION}
              >
                <SegmentedControl.Segment id="first">
                  First item
                </SegmentedControl.Segment>
                <SegmentedControl.Segment id="second">
                  Second item
                </SegmentedControl.Segment>
                <SegmentedControl.Segment id="third">
                  Third item
                </SegmentedControl.Segment>
              </SegmentedControl>
            </div>
          </Section>

          <Section
            description="The one place in the selection family a product's accent shows: the filled part of the track, with the rest on the container role. The thumb is ink in a surface ring and the value is ink in the mono face."
            title="Slider"
          >
            <Stack gap="lg">
              <Slider defaultValue={40} label="Label" showStops step={10} />
              <Slider
                defaultValue={RANGE}
                label="Label"
                thumbLabels={RANGE_LABELS}
              />
            </Stack>
          </Section>

          <Section
            description="The track is sunken inside an outline edge while off and fills with ink once on, with the thumb growing from the outline role to on-ink. Disabled, the track empties and the thumb keeps its size and place, so the switch still reads as on."
            title="Switch"
          >
            <div {...stylex.props(styles.row)}>
              <Switch>Label</Switch>
              <Switch defaultSelected icon>
                Label
              </Switch>
              <Switch defaultSelected icon isDisabled>
                Label
              </Switch>
            </div>
          </Section>

          <GroupHeading title="Inputs" />

          <Section
            description="A search field wired to a list box, so the filtering is the component and the pill and the rows are all it draws. The card is the page's, giving the pair an edge and a measure the wrapper itself never sets."
            title="Autocomplete"
          >
            <div {...stylex.props(styles.autocomplete)}>
              <Card padding="none" variant="outlined">
                <Autocomplete>
                  <SearchField label="Search" placeholder="Search" />
                  <ListBox aria-label="Label" selectionMode="single">
                    {SHOWCASE_OPTIONS}
                  </ListBox>
                </Autocomplete>
              </Card>
            </div>
          </Section>

          <Section
            description="The dates and the weekday row take body large from the type scale and the month in the header label large, and the chosen day sits on the primary role. A marked day's dashes take the caution role and its dot on surface variant, and the legend body small."
            title="Calendar"
          >
            <Calendar
              aria-label="Label"
              defaultValue={SHOWCASE_DATE}
              markerKinds={SHOWCASE_MARKER_KINDS}
              markers={SHOWCASE_MARKERS}
              showMarkerLegend
            />
          </Section>

          <Section
            description="The plane's colour is its value rather than a role, so what a scheme reaches is the corner it is cut to and the ring around its thumb."
            title="ColorArea"
          >
            <div {...stylex.props(styles.swatchPlane)}>
              <ColorArea
                aria-label="Label"
                defaultValue={SHOWCASE_TRANSPARENT}
                xChannel="saturation"
                yChannel="lightness"
              />
            </div>
          </Section>

          <Section
            description="Kanso's field holding a colour, so what a scheme reaches is the field chrome — the swatch beside it is the value rather than a role."
            title="ColorField"
          >
            <ColorField
              defaultValue={SHOWCASE_SWATCHES[0]}
              label="Label"
              leadingIcon={SHOWCASE_FIELD_SWATCH}
            />
          </Section>

          <Section
            description="The trigger is the one part a scheme reaches: its container and its label take the surface roles, while everything on the surface it opens carries a colour rather than a role."
            title="ColorPicker"
          >
            <div {...stylex.props(styles.row)}>
              <ColorPicker defaultValue={SHOWCASE_SWATCHES[0]} label="Label" />
            </div>
          </Section>

          <Section
            description="A hue track and an alpha track. The gradient is the value; the track's corner, and the chequer behind the alpha one, are the scheme's."
            title="ColorSlider"
          >
            <ColorSlider
              channel="hue"
              colorSpace="hsl"
              defaultValue={SHOWCASE_SWATCHES[0]}
              label="Label"
            />
            <ColorSlider
              channel="alpha"
              defaultValue={SHOWCASE_TRANSPARENT}
              label="Label"
            />
          </Section>

          <Section
            description="The hue ring's colour is its value rather than a role, so what a scheme reaches is the ring's own thickness and the ring around its thumb."
            title="ColorWheel"
          >
            <ColorWheel defaultValue={SHOWCASE_TRANSPARENT} outerRadius={60} />
          </Section>

          <Section
            description="A text field that filters a list box, in Select's look, so it draws Kanso's field and the menu surface at once."
            title="ComboBox"
          >
            <ComboBox label="Label" options={SHOWCASE_OPTIONS} />
          </Section>

          <Section
            description="A read-only field with the value it copies, so it draws the field's own surface and the button that sits in its trailing slot."
            title="CopyField"
          >
            <CopyField value="--kui-color-primary" />
          </Section>

          <Section
            description="Segments edited one at a time inside Kanso's field, so the field's own chrome is what a scheme reaches."
            title="DateField"
          >
            <DateField defaultValue={SHOWCASE_DATE} label="Label" />
          </Section>

          <Section
            description="The same segments with a calendar behind a trigger, so the field chrome and the popover surface are drawn together."
            title="DatePicker"
          >
            <DatePicker defaultValue={SHOWCASE_DATE} label="Label" />
          </Section>

          <Section
            description="Two sets of segments in one box, with a range calendar on the panel the trigger opens."
            title="DateRangePicker"
          >
            <DateRangePicker defaultValue={SHOWCASE_RANGE} label="Label" />
          </Section>

          <Section
            description="The outlined card's rule again, dashed, so a scheme that moves the card's rule moves the drop target with it."
            title="DropZone"
          >
            <DropZone label="Drop a file here">
              <FileTrigger>
                <Button variant="outlined">Label</Button>
              </FileTrigger>
            </DropZone>
          </Section>

          <Section
            description="A form draws nothing and lays nothing out: it hands the fields inside it their validation behaviour, and a message it reports lands in the field's own supporting text."
            title="Form"
          >
            <Form aria-label="Label">
              <Stack gap="md">
                <TextField defaultValue="Label" label="Label" />
                <TextField
                  defaultValue="Label"
                  error="Supporting line"
                  label="Label"
                />
              </Stack>
            </Form>
          </Section>

          <Section
            description="Kanso's field around a value the field formats itself, in the tabular figures the type scale carries. The stacked steppers sit inside the box's end, under its corner radius; the side-by-side ones share the value's line, which a scheme's own line heights and padding move. A value at its bound disables the stepper that would pass it."
            title="NumberField"
          >
            <NumberField defaultValue={1234.5} label="Label" />
            <NumberField
              defaultValue={1234.5}
              label="Label"
              steppers="horizontal"
            />
            <NumberField
              defaultValue={10}
              label="Label"
              maxValue={10}
              steppers="horizontal"
            />
          </Section>

          <Section
            description="The days between the two ends sit on secondary container, with the ends themselves on primary."
            title="RangeCalendar"
          >
            <RangeCalendar aria-label="Label" defaultValue={SHOWCASE_RANGE} />
          </Section>

          <Section
            description="Kanso's search pill on the sunken surface, its icon and placeholder in the muted ink that marks it as a field, and a 2px critical border once there is a message."
            title="SearchField"
          >
            <Stack gap="md">
              <SearchField
                label="Supporting text"
                placeholder="Supporting text"
              />
              <SearchField
                error="Supporting line"
                label="Supporting text"
                placeholder="Supporting text"
              />
            </Stack>
          </Section>

          <Section
            description="Opens on the search bar's surface container high, its header over a divider in the outline role and its back and clear icons in the on-surface pair the bar's own take."
            title="SearchView"
          >
            <SearchView>
              <Button variant="outlined">Open search</Button>
              <SearchView.Content
                label="Supporting text"
                placeholder="Supporting text"
              >
                <ListBox aria-label="Label">
                  <ListBox.Item id="first">First item</ListBox.Item>
                  <ListBox.Item id="second">Second item</ListBox.Item>
                  <ListBox.Item id="third">Third item</ListBox.Item>
                </ListBox>
              </SearchView.Content>
            </SearchView>
          </Section>

          <Section
            description="Kanso's field with a chevron at its end, its options on the menu surface, so a scheme reaches the field's border and the menu's shadow at once."
            title="Select"
          >
            <Select
              defaultValue="second"
              label="Label"
              options={SHOWCASE_OPTIONS}
            />
          </Section>

          <Section
            description="Kanso's field grown to several lines, at least 96px tall, with the label above it as every field's is."
            title="TextArea"
          >
            <TextArea
              defaultValue={'First line.\nSecond line.\nThird line.'}
              label="Label"
            />
          </Section>

          <Section
            description="Kanso's field: a label above a bordered box on the raised surface, the border in the outline role at 3:1, turning ink and ringed in the focus colour while focused, or 2px of critical once there is a message, which carries its own icon. A read-only field sinks into the sunken surface. A password field's show toggle is a standard icon button in the trailing slot, its icon in the muted ink until it is pressed."
            title="TextField"
          >
            <Stack gap="md">
              <TextField defaultValue="" label="Label" />
              <TextField defaultValue="Label" label="Label" />
              <TextField
                defaultValue="01"
                description="Supporting line"
                label="Label"
                numeric
              />
              <TextField
                defaultValue="Label"
                error="Supporting line"
                label="Label"
              />
              <TextField
                characterCount
                defaultValue="Label"
                description="Supporting line"
                label="Label"
                leadingIcon={<SearchGlyph {...stylex.props(styles.glyph)} />}
                maxLength={20}
                suffix="Suffix"
              />
              <TextField defaultValue="Label" label="Label" passwordToggle />
              <TextField defaultValue="Label" isReadOnly label="Label" />
            </Stack>
          </Section>

          <Section
            description="The date field's segments again on a clock, inside the same box and the same chrome."
            title="TimeField"
          >
            <TimeField defaultValue={SHOWCASE_TIME} label="Label" />
          </Section>

          <Section
            description="The time field's segments with a clock button in the box, behind which the dial sits on the container a scheme fills."
            title="TimePicker"
          >
            <TimePicker defaultValue={SHOWCASE_TIME} label="Label" />
          </Section>

          <Section
            description="Tokens sit on a container pair inside the field's own box, so a scheme moves the two independently."
            title="TokenField"
          >
            <TokenField defaultValue={SHOWCASE_TOKENS} label="Label" />
          </Section>

          <GroupHeading title="Content" />

          <Section
            description="A circle for a person, with initials in the voice face, in its three tones — container under ink, ink under on-ink, and accent-soft under on-accent-soft — at its three sizes, the square a team takes, and the anonymous person a blank name draws."
            title="Avatar"
          >
            <div {...stylex.props(styles.inline)}>
              {AVATAR_TONES.map((tone) => (
                <Avatar
                  key={tone}
                  name={tone === 'accent' ? 'Label' : 'Ada Lovelace'}
                  tone={tone}
                />
              ))}
              <Avatar name="Grace Hopper" size="sm" />
              <Avatar name="Grace Hopper" size="lg" />
              <Avatar group name="Grace Hopper" />
              <Avatar name="" />
            </div>
          </Section>

          <Section
            description="Ink under on-ink, ringed in paper, on the corner of an icon: the dot, and the count. Each sits on an icon button whose name carries what the mark says."
            title="Badge"
          >
            <div {...stylex.props(styles.inline)}>
              <IconButton aria-label="Label, new">
                <Badge>
                  <MenuIcon />
                </Badge>
              </IconButton>
              <IconButton aria-label="Label, 3 new">
                <Badge count={3}>
                  <MenuIcon />
                </Badge>
              </IconButton>
            </div>
          </Section>

          <Section
            description="A week of values in ink with the current one in the accent and its label bold in ink, a check in ink over each bar that met the dashed goal rule in the outline role, and the values and labels in ink and ink-muted, so a scheme that moves ink, accent or outline moves the chart."
            title="BarChart"
          >
            <BarChart
              goal={SHOWCASE_GOAL}
              items={SHOWCASE_SERIES}
              label="Label"
            />
          </Section>

          <Section
            description="The surface role under ink, with the default card lifted by shadow-1 and the flat one drawing a divider hairline instead. A disabled card fills at 12% of ink and fades what it holds to 38%."
            title="Card"
          >
            <Feed minItemWidth="260px">
              {CARD_VARIANTS.map((variant) => (
                <Card key={variant} variant={variant}>
                  <Stack gap="sm">
                    <Text variant="titleMedium">Headline</Text>
                    <Text tone="muted" variant="bodySmall">
                      Supporting line
                    </Text>
                    <div {...stylex.props(styles.row)}>
                      <Currency value={1240.5} />
                      <Tag>Label</Tag>
                    </div>
                  </Stack>
                </Card>
              ))}
              <Card interactive isDisabled variant="outlined">
                <Stack gap="sm">
                  <Text variant="titleMedium">Headline</Text>
                  <Text tone="muted" variant="bodySmall">
                    Supporting line
                  </Text>
                </Stack>
              </Card>
            </Feed>
          </Section>

          <Section
            description="Every item is cut to the extra-large corner, the spacing scale sets the gaps between items and the padding at either end, and previous and next are standard icon buttons, in ink."
            title="Carousel"
          >
            <Carousel itemSize={200} label="Label">
              {CAROUSEL_LABELS.map((item, index) => (
                <Carousel.Item key={item}>
                  <div
                    {...stylex.props(
                      styles.carouselTile,
                      CAROUSEL_TONES[index % CAROUSEL_TONES.length],
                    )}
                  >
                    <Text tone="inherit" variant="titleMedium">
                      {item}
                    </Text>
                  </div>
                </Carousel.Item>
              ))}
            </Carousel>
          </Section>

          <Section
            description="An inline span in the mono face the scheme's type carries, taking its colour and its size from the text around it, and a block on the scheme's sunken surface and medium corner, its caption and Copy above it."
            title="Code"
          >
            <div {...stylex.props(styles.intro)}>
              <Text block variant="bodyLarge">
                A line naming <Code>--kui-radius-md</Code>
              </Text>
              <Text block tone="muted" variant="bodyLarge">
                A muted line naming <Code>--kui-radius-md</Code>
              </Text>
              <Code block copyable label="CSS">
                {':root {\n  --kui-radius-md: 12px;\n}'}
              </Code>
            </div>
          </Section>

          <Section
            description="A swatch's colour is its content, so these stay literal on purpose — the chequer behind the transparent one is what follows the theme."
            title="ColorSwatch"
          >
            <div {...stylex.props(styles.row)}>
              <ColorSwatch color={SHOWCASE_SWATCHES[0]} />
              <ColorSwatch color={SHOWCASE_TRANSPARENT} />
            </div>
          </Section>

          <Section
            description="An amount takes the positive or negative role from its sign, and tabular figures from the type scale, so a column of them lines up."
            title="Currency"
          >
            <div {...stylex.props(styles.row)}>
              <Currency value={1240.5} />
              <Currency currency="EUR" value={-42} />
              <Currency value={0} />
            </div>
          </Section>

          <Section
            description="The header draws the shared row with a caret that turns, and the panel takes the surface under it."
            title="Disclosure"
          >
            <Card padding="none" variant="outlined">
              <Disclosure defaultExpanded>
                <Disclosure.Header supporting="Supporting line">
                  First item
                </Disclosure.Header>
                <Disclosure.Panel>
                  <Text tone="muted" variant="bodyMedium">
                    Supporting line
                  </Text>
                </Disclosure.Panel>
              </Disclosure>
            </Card>
          </Section>

          <Section
            description="Several of those under one container, with a rule between each pair drawn from the same role the borders around them take."
            title="DisclosureGroup"
          >
            <Card padding="none" variant="outlined">
              <DisclosureGroup defaultExpandedKeys={SHOWCASE_SELECTION}>
                <Disclosure id="first">
                  <Disclosure.Header supporting="Supporting line">
                    First item
                  </Disclosure.Header>
                  <Disclosure.Panel>
                    <Text tone="muted" variant="bodyMedium">
                      Supporting line
                    </Text>
                  </Disclosure.Panel>
                </Disclosure>
                <Disclosure id="second">
                  <Disclosure.Header supporting="Supporting line">
                    Second item
                  </Disclosure.Header>
                  <Disclosure.Panel>
                    <Text tone="muted" variant="bodyMedium">
                      Supporting line
                    </Text>
                  </Disclosure.Panel>
                </Disclosure>
              </DisclosureGroup>
            </Card>
          </Section>

          <Section
            description="A hairline in the divider role: full width, inset at the leading end, and inset at both; upright in a line of text, where it is one line tall; and the now line, its label in on-accent on an accent pill beside an accent rule."
            title="Divider"
          >
            <Card padding="none" variant="outlined">
              <ListItem>First item</ListItem>
              <Divider />
              <ListItem>Second item</ListItem>
              <Divider inset="start" />
              <ListItem>Third item</ListItem>
              <Divider inset="both" />
              <ListItem>Fourth item</ListItem>
              <Divider label="Now · 14:32" />
              <ListItem>Fifth item</ListItem>
            </Card>
            <div>
              <Text variant="bodyMedium">First item</Text>{' '}
              <Divider orientation="vertical" />{' '}
              <Text variant="bodyMedium">Second item</Text>
            </div>
          </Section>

          <Section
            description="A grid described by its cell rather than by its columns, which is what lets it reflow with the pane it sits in. It paints nothing, so what a scheme reaches is the gap between the cells."
            title="Feed"
          >
            <Feed minItemWidth="220px">
              <Placeholder>First item</Placeholder>
              <Placeholder>Second item</Placeholder>
              <Placeholder>Third item</Placeholder>
            </Feed>
          </Section>

          <Section
            description="The hero in the voice face over its label and caption in ink-muted, then figures in mono with tabular digits: coming in in positive with its plus, an ordinary payment out in ink with its minus, and a loss in negative, so the sign says which way each moves before the colour does."
            title="Figure"
          >
            <Stack gap="lg">
              <Figure
                caption="Supporting line"
                label="Label"
                minimumFractionDigits={2}
                value={1240.5}
                variant="hero"
              />
              <div {...stylex.props(styles.row)}>
                <Figure
                  minimumFractionDigits={2}
                  tone="positive"
                  value={106.2}
                />
                <Figure value={-11.95} />
                <Figure minimumFractionDigits={2} tone="negative" value={-88} />
                <Figure unit="min" value={50} />
              </div>
            </Stack>
          </Section>

          <Section
            description="A searched-for term marked inside a result's title and its line under it, on the soft accent fill with its text on it and a thin underline, at the weight of the text around it."
            title="Highlight"
          >
            <ListItem
              supporting={
                <Highlight query="plan">Supporting line of the plan</Highlight>
              }
            >
              <Highlight query="plan">Reading plan</Highlight>
            </ListItem>
          </Section>

          <Section
            description="Labels in ink-muted beside values in ink, a figure in the mono face, a caution tag after a value, and a Copy button in the accent, so a scheme that moves ink, ink-muted, the caution pair or the product's colour moves the list."
            title="KeyValueList"
          >
            <KeyValueList items={SHOWCASE_PAIRS} />
          </Section>

          <Section
            description="A key drawn with a border and a rule under it, sized from the text around it rather than from a step of the scale."
            title="Keycap"
          >
            <div {...stylex.props(styles.row)}>
              <Keycap>Esc</Keycap>
            </div>
          </Section>

          <Section
            description="Kanso's row under selection: accent-soft under on-accent-soft and a semibold title, with a checkbox drawn on every row while the list toggles and a divider hairline between rows."
            title="List"
          >
            <Card padding="none" variant="outlined">
              <List
                aria-label="Label"
                defaultSelectedKeys={SHOWCASE_SELECTION}
                selectionMode="multiple"
              >
                <List.Item id="first" supporting="Supporting line">
                  First item
                </List.Item>
                <List.Item id="second" supporting="Supporting line">
                  Second item
                </List.Item>
                <List.Item id="third" supporting="Supporting line">
                  Third item
                </List.Item>
              </List>
            </Card>
          </Section>

          <Section
            description="Kanso's row, flat in ink, with its meta line in ink-muted and its trail in mono, the three avatar tones leading. An outlined card with no padding of its own holds the rows, so the rules between them start where a row's own content does, under the avatar, rather than running edge to edge."
            title="ListItem"
          >
            <Card padding="none" variant="outlined">
              {ROWS.map(({ amount, name: person, tone }, index) => (
                <div key={person}>
                  {index === 0 ? null : <Divider inset="start" />}
                  <ListItem
                    interactive
                    leading={<Avatar decorative name={person} tone={tone} />}
                    supporting="Supporting line"
                    trailing={<Currency value={amount} />}
                  >
                    {person}
                  </ListItem>
                </div>
              ))}
            </Card>
          </Section>

          <Section
            description="A rounded square for a thing, tinted from the same container/on-container pairs the avatar takes, at each tone and at the avatar's three sizes."
            title="ProductIcon"
          >
            <div {...stylex.props(styles.inline)}>
              {PRODUCT_ICON_TONES.map((tone) => (
                <ProductIcon key={tone} name="Label" tone={tone} />
              ))}
              <ProductIcon name="Label" size="sm" />
              <ProductIcon name="Label" size="lg" />
            </div>
          </Section>

          <Section
            description="The handles and arrows are standard icon buttons in ink, the names in ink and the places in muted ink, with a divider between rows; the first row's up and the last row's down fade to ink at 38%. A lifted row lies on the surface inside a 2px accent outline."
            title="ReorderableList"
          >
            <ReorderableList
              aria-label="Label"
              items={SHOWCASE_ROWS}
              onMove={IGNORE_MOVE}
            />
          </Section>

          <Section
            description="The spotlight fill under on-spotlight, with the eyebrow and meta in on-spotlight-muted, the lead disc in spotlight-button and the late status in caution-soft. The main action fills spotlight-button, the tonal one spotlight-tonal, and the outlined one draws a spotlight-line edge, each ringed in on-spotlight when focused."
            title="SpotlightCard"
          >
            <div {...stylex.props(styles.spotlight)}>
              <SpotlightCard
                eyebrow="1 of 3"
                headingLevel={3}
                icon={<CircleIcon />}
                meta="Supporting line"
                status="Late"
                title="Headline"
              >
                <SpotlightCard.Action>First action</SpotlightCard.Action>
                <SpotlightCard.Action variant="tonal">
                  Second action
                </SpotlightCard.Action>
                <SpotlightCard.Action variant="outlined">
                  Third action
                </SpotlightCard.Action>
              </SpotlightCard>
            </div>
          </Section>

          <Section
            description="Each numeral is set in the mono face inside a 1.5px ring in ink, with the title in ink and the supporting line in ink-muted beside it. The ring is a circle whatever corners a scheme sets, since it marks a step rather than holding content."
            title="StepList"
          >
            <StepList>
              <StepList.Item title="First step">Supporting line</StepList.Item>
              <StepList.Item title="Second step">Supporting line</StepList.Item>
              <StepList.Item title="Third step">Supporting line</StepList.Item>
            </StepList>
          </Section>

          <Section
            description="Kanso's compact table, named by its caption in the voice face: a header in ink-muted over a divider hairline, rows in ink, and a selected row in the same accent-soft a selected list row takes, so the two cannot come apart under a scheme. Its value column is aligned to the end, which sets it in mono, and is a Currency in the inherit tone: an amount's own colour role over a selected row's container is one colour family on top of another, so each amount takes its row's colour and leaves the sign to say which way it goes."
            title="Table"
          >
            <Card padding="none" variant="outlined">
              <Table
                caption="Headline"
                defaultSelectedKeys={SHOWCASE_TABLE_SELECTION}
                selectionMode="multiple"
              >
                <Table.Header>
                  <Table.Column id="colSelect" selection />
                  <Table.Column id="colName" isRowHeader>
                    Label
                  </Table.Column>
                  <Table.Column align="end" id="colValue">
                    Value
                  </Table.Column>
                </Table.Header>
                <Table.Body>
                  {ROWS.map(({ amount, name: person }) => (
                    <Table.Row id={person} key={person}>
                      <Table.Cell selection />
                      <Table.Cell>{person}</Table.Cell>
                      <Table.Cell align="end">
                        <Currency tone="inherit" value={amount} />
                      </Table.Cell>
                    </Table.Row>
                  ))}
                </Table.Body>
              </Table>
            </Card>
          </Section>

          <Section
            description="Kanso's status pill at each tone: the plain container under ink, the solid accent kept for &quot;Now&quot;, then the soft accent, positive, caution, negative and critical containers under their own on-colours, so a scheme that sets the accent moves the two accent tags and nothing else. Last, the dashed tag for what is not settled yet, whose border is the scheme's outline role."
            title="Tag"
          >
            <div {...stylex.props(styles.row)}>
              {TAG_TONES.map((tone) => (
                <Tag key={tone} tone={tone}>
                  {TAG_WORDS[tone]}
                </Tag>
              ))}
              <Tag icon={<CloudUploadIcon />} variant="dashed">
                Not sent yet
              </Tag>
            </div>
          </Section>

          <Section
            description="The scale and the tones, which is where a scheme's typeface and its semantic colour roles are read straight off."
            title="Text"
          >
            <Stack gap="sm">
              <Text variant="displaySmall">Headline</Text>
              <Text variant="headlineSmall">Headline</Text>
              <Text variant="titleLarge">Headline</Text>
              <Text variant="bodyLarge">Supporting line</Text>
              <Text variant="labelSmall">Label</Text>
            </Stack>
            <div {...stylex.props(styles.row)}>
              <Text tone="primary">Primary</Text>
              <Text tone="muted">Muted</Text>
              <Text tone="positive">Positive</Text>
              <Text tone="negative">Negative</Text>
              <Text tone="error">Error</Text>
            </div>
          </Section>

          <Section
            description="Rows on Kanso's list row with their times in ink-muted mono and a status mark each; the done row before now folds behind a disclosure, and now is the one place the accent goes, a pill and a line across the day."
            title="Timeline"
          >
            <Timeline defaultEarlierExpanded now={SHOWCASE_NOW}>
              <Timeline.Item
                state="done"
                supporting="Supporting line"
                time={SHOWCASE_EARLIER}
              >
                First item
              </Timeline.Item>
              <Timeline.Item
                shape="square"
                state="late"
                supporting="Supporting line"
                time={SHOWCASE_LATE}
              >
                Second item
              </Timeline.Item>
              <Timeline.Item
                shape="pill"
                supporting="Supporting line"
                time={SHOWCASE_NEXT}
              >
                Third item
              </Timeline.Item>
            </Timeline>
          </Section>

          <Section
            description="The shared row again at two depths, with a caret on the row that opens and the caret's own width of indent under it."
            title="Tree"
          >
            <Card padding="none" variant="outlined">
              <Tree
                aria-label="Label"
                defaultExpandedKeys={SHOWCASE_SELECTION}
                defaultSelectedKeys={SHOWCASE_SELECTION}
                selectionMode="multiple"
              >
                <Tree.Item headline="First item" id="first" />
                <Tree.Item headline="Second item" id="second">
                  <Tree.Item headline="Third item" id="third" />
                </Tree.Item>
              </Tree>
            </Card>
          </Section>

          <GroupHeading title="Status" />

          <Section
            description="Each tone is its soft fill under its on-soft text, with an icon that names it: caution's warning and critical's error in their bright colours, positive's check and info's mark in the text colour. The action is the ink button at its small size."
            title="InlineAlert"
          >
            <InlineAlert title="Late" tone="caution">
              · First item is past its due time.
            </InlineAlert>
            <InlineAlert title="Done" tone="positive">
              · Every item is complete.
            </InlineAlert>
            <InlineAlert title="Worth knowing" tone="info">
              · Second item moved to the next page.
            </InlineAlert>
            <InlineAlert
              action={SHOWCASE_RETRY}
              title="Couldn't save the file."
              tone="critical"
            >
              Check the connection and try again.
            </InlineAlert>
          </Section>

          <Section
            description="The morphing shape in accent on its own, at Kanso's 40 and 24, and on a container circle when contained."
            title="LoadingIndicator"
          >
            <div {...stylex.props(styles.row)}>
              <LoadingIndicator aria-label="Label" />
              <LoadingIndicator aria-label="Label" size="sm" />
              <LoadingIndicator aria-label="Label" contained />
            </div>
          </Section>

          <Section
            description="The fill takes accent, ink, positive or negative on a container track, and each ranked tone says so in a word and a glyph as well. A segmented meter counts in figures, hatches a late item in caution and names it in a caution caption of its own, and the thick one marks its target. The last measures on a scale of its own and writes its value in units."
            title="Meter"
          >
            <Meter label="Label" value={60} />
            <Meter
              caption="Supporting line"
              label="Label"
              tone="ink"
              value={60}
            />
            <Meter
              caption="Within range"
              label="Label"
              tone="positive"
              value={40}
            />
            <Meter
              caption="Over the limit"
              label="Label"
              tone="negative"
              value={94}
            />
            <Meter label="Label" late={1} maxValue={4} segments={4} value={2} />
            <Meter
              caption="Target 50%"
              label="Label"
              size="lg"
              target={50}
              tone="ink"
              value={64}
            />
            <Meter
              formatOptions={METER_BYTES}
              label="Label"
              maxValue={512}
              value={318}
            />
          </Section>

          <Section
            description="The bar and the arc take accent and the track container, linear and circular, flat and wavy alike; the indeterminate line slides a bar across its track."
            title="ProgressIndicator"
          >
            <ProgressIndicator label="Label" showValue value={60} />
            <ProgressIndicator aria-label="Label" isIndeterminate />
            <ProgressIndicator aria-label="Label" shape="wavy" value={60} />
            <div {...stylex.props(styles.row)}>
              <ProgressIndicator
                aria-label="Label"
                value={60}
                variant="circular"
              />
              <ProgressIndicator
                aria-label="Label"
                isIndeterminate
                variant="circular"
              />
              <ProgressIndicator
                aria-label="Label"
                shape="wavy"
                value={60}
                variant="circular"
              />
            </div>
          </Section>

          <Section
            description="The three states of a large ring: active, its arc in the accent over a container track with the accent pill; paused, its arc in ink with a pause glyph; done, the whole ring in ink with a check. The number is ink in the mono face and the words around it ink-muted, so a scheme that moves accent, ink, ink-muted or container moves the ring."
            title="ProgressRing"
          >
            <div {...stylex.props(styles.row)}>
              <ProgressRing
                caption="Supporting line"
                label="Label"
                statusLabel="Active"
                value={44}
                valueLabel="01:00"
              />
              <ProgressRing
                caption="Supporting line"
                label="Label"
                status="paused"
                statusLabel="Paused"
                value={44}
                valueLabel="01:00"
              />
              <ProgressRing
                caption="Supporting line"
                label="Label"
                status="done"
                statusLabel="Done"
                valueLabel="02:00"
              />
            </div>
          </Section>

          <Section
            description="Bars and circles on the highest surface container a scheme sets, the bars at its smallest corner, in rows at the list's two heights."
            title="Skeleton"
          >
            <Card padding="none" variant="outlined">
              <Skeleton>
                <Skeleton.Row>
                  <Skeleton.Bar size="md" width="60%" />
                </Skeleton.Row>
                <Skeleton.Row leading={<Skeleton.Circle />} lines={2}>
                  <Skeleton.Bar width="40%" />
                  <Skeleton.Bar size="md" width="70%" />
                </Skeleton.Row>
              </Skeleton>
            </Card>
          </Section>

          <Section
            description="The four shapes, and the states: filled ink for done, outlined for next, accent for now, the one thing happening now, a caution hatch for late, a slash for missed, an ink-muted bar for skipped and a caution fill for something that needs attention, each said again in the label in ink-muted. The large marks hold a glyph in the colour their fill or outline sets."
            title="StatusMark"
          >
            <div {...stylex.props(styles.row)}>
              <StatusMark shape="circle">First item · done</StatusMark>
              <StatusMark shape="pill" state="next">
                Second item · next
              </StatusMark>
              <StatusMark shape="diamond" state="late">
                Third item · late
              </StatusMark>
              <StatusMark shape="square" state="now">
                Fourth item · now
              </StatusMark>
              <StatusMark shape="square" state="missed">
                Fifth item · missed
              </StatusMark>
              <StatusMark shape="pill" state="skipped">
                Sixth item · skipped
              </StatusMark>
              <StatusMark shape="diamond" state="caution">
                Seventh item · needs attention
              </StatusMark>
              <StatusMark shape="circle" size="lg">
                Eighth item · done
              </StatusMark>
              <StatusMark shape="circle" size="xl">
                Ninth item · done
              </StatusMark>
              <StatusMark shape="square" size="xl" state="missed">
                Tenth item · missed
              </StatusMark>
            </div>
          </Section>

          <GroupHeading title="Feedback" />

          <Section
            description="One question over the page, answered before going on. The surface, the 28px corner, the shadow, the scrim and the ink action are the scheme's."
            title="Dialog"
          >
            <div {...stylex.props(styles.row)}>
              <Dialog>
                <Button variant="outlined">Open dialog</Button>
                <Dialog.Content role="alertdialog">
                  <Dialog.Header>
                    <Dialog.Title>Skip this item?</Dialog.Title>
                  </Dialog.Header>
                  <Dialog.Body>
                    It shows as skipped. You can add it later.
                  </Dialog.Body>
                  <Dialog.Footer>
                    <Button slot="close" variant="text">
                      Cancel
                    </Button>
                    <Button slot="close" variant="filled">
                      Skip item
                    </Button>
                  </Dialog.Footer>
                </Dialog.Content>
              </Dialog>
            </div>
          </Section>

          <Section
            description="The four status marks, the title and a list done's check read Kanso's ink, the lines its ink-muted and the t-section, t-body and t-body-small type steps, and the button the accent, or the container for a status, that a scheme sets."
            title="EmptyState"
          >
            <div {...stylex.props(styles.row)}>
              <EmptyState
                action={EMPTY_STATE_ACTION}
                description="Supporting line"
                headingLevel={3}
                title="Headline"
              />
              <EmptyState
                action={EMPTY_STATE_ACTION}
                description="Supporting line"
                headingLevel={3}
                kind="status"
                title="Headline"
              />
            </div>
            <EmptyState
              description="Supporting line"
              detail="Detail line"
              kind="done"
            />
          </Section>

          <Section
            description="The panel is anchored to the control that opened it, and takes its surface, corner and elevation from the same tokens the page does. A hovered popover holds what a tooltip cannot: its own buttons and links stay reachable while the pointer is inside it. The pressed one points at its trigger with an arrow drawn in the panel's own fill."
            title="Popover"
          >
            <div {...stylex.props(styles.row)}>
              <Popover trigger="hover">
                <Button variant="outlined">Hover for a popover</Button>
                <Popover.Content>
                  <Popover.Title>Headline</Popover.Title>
                  <Popover.Description>
                    A hovered popover holds what a tooltip cannot: its own
                    buttons and links stay reachable while the pointer is inside
                    it.
                  </Popover.Description>
                </Popover.Content>
              </Popover>
              <Popover>
                <Button variant="outlined">Open popover</Button>
                <Popover.Content arrow>
                  <Popover.Title>Headline</Popover.Title>
                  <Popover.Description>
                    The panel is anchored to the control that opened it, and
                    takes its surface, corner and elevation from the same tokens
                    the page does.
                  </Popover.Description>
                  <Stack direction="row" gap="sm" justify="end">
                    <Button slot="close" variant="text">
                      Dismiss
                    </Button>
                  </Stack>
                </Popover.Content>
              </Popover>
            </div>
          </Section>

          <Section
            description="A short task over the page, from the bottom on a phone and the side on a wide window. Portalled to the end of the body, it takes the scheme's surface, corner, handle and ink action there as well as on the canvas."
            title="Sheet"
          >
            <div {...stylex.props(styles.row)}>
              <Sheet>
                <Button variant="outlined">Open sheet</Button>
                <Sheet.Content>
                  <Sheet.Handle />
                  <Sheet.Header>
                    <Sheet.Title>Add an item</Sheet.Title>
                    <IconButton aria-label="Close" slot="close">
                      <CloseIcon />
                    </IconButton>
                  </Sheet.Header>
                  <Sheet.Body>
                    <TextField label="Label" />
                  </Sheet.Body>
                  <Sheet.Footer>
                    <Button slot="close" variant="filled">
                      Add item
                    </Button>
                  </Sheet.Footer>
                </Sheet.Content>
              </Sheet>
            </div>
          </Section>

          <Section
            description="A message on Kanso's ink, its text in on-ink and its action and focus ring in accent-on-ink, with its corner and lift off the --kui-radius-kanso-* and --kui-shadow-kanso-* steps. It has no trigger of its own, so the page carries a button that shows one."
            title="Snackbar"
          >
            <div {...stylex.props(styles.row)}>
              <Button onPress={showSnackbar} variant="tonal">
                Show a snackbar
              </Button>
              <Snackbar queue={SHOWCASE_MESSAGES} />
            </div>
          </Section>

          <Section
            description="Kanso's ink again, at the caption size, under the icon-only control it names."
            title="Tooltip"
          >
            <div {...stylex.props(styles.row, styles.tooltipRow)}>
              <Tooltip defaultOpen label="Search">
                <IconButton aria-label="Search">
                  <SearchGlyph {...stylex.props(styles.glyph)} />
                </IconButton>
              </Tooltip>
            </div>
          </Section>

          <GroupHeading title="Navigation" />

          <Section
            description="The bar above is this component, at its medium size: a leading and a trailing icon button in ink at either end of the top bar, and Kanso's page head under them, the headline in the voice face over a muted subtitle, all on paper, so a scheme reaches it through paper, ink, ink-muted and the voice face. It is drawn there rather than here because its headline is the page's only first-level heading."
            title="AppBar"
          />

          <Section
            description="The trail is ink-muted with its links underlined in the outline role, and the page you are on is ink at weight 600, so a scheme that moves ink, ink-muted or outline moves the trail."
            title="Breadcrumbs"
          >
            <Breadcrumbs aria-label="Label">
              <Breadcrumbs.Item href="#first">First item</Breadcrumbs.Item>
              <Breadcrumbs.Item href="#second">Second item</Breadcrumbs.Item>
              <Breadcrumbs.Item>Third item</Breadcrumbs.Item>
            </Breadcrumbs>
          </Section>

          <Section
            description="Items in ink on the Kanso surface with its 12px corner and shadow, icons in ink-muted, a divider hairline between the ones that belong apart, and a critical item last. The trigger is a button placed directly inside it."
            title="Menu"
          >
            <div {...stylex.props(styles.row)}>
              <Menu>
                <Button variant="outlined">Open a menu</Button>
                <Menu.Content>
                  <Menu.Item id="first">First item</Menu.Item>
                  <Menu.Item id="second">Second item</Menu.Item>
                  <Menu.Divider />
                  <Menu.Item id="third" isCritical>
                    Third item
                  </Menu.Item>
                </Menu.Content>
              </Menu>
            </div>
          </Section>

          <Section
            description="Kanso's bar on the surface a scheme sets, a divider hairline along its top: the current destination's pill is ink with its icon in on-ink and its label ink at 700, every other in ink-muted, and a badge's ring is the bar's own surface."
            title="NavigationBar"
          >
            <NavigationBar aria-label="First label" selectedRoute="#first">
              <NavigationBar.Item href="#first" icon={<MenuIcon />}>
                First item
              </NavigationBar.Item>
              <NavigationBar.Item
                badge={3}
                badgeLabel="3 new"
                href="#second"
                icon={<MoreIcon />}
              >
                Second item
              </NavigationBar.Item>
              <NavigationBar.Item href="#third" icon={<PlusIcon />}>
                Third item
              </NavigationBar.Item>
            </NavigationBar>
          </Section>

          <Section
            description="Kanso's pane on the paper a scheme sets: the current row lifted onto the surface with its shadow and the accent selection bar, its label ink at 600, every other row in ink-muted, and a section headed in ink-muted."
            title="NavigationPane"
          >
            <NavigationPane aria-label="Fourth label" selectedRoute="#first">
              <NavigationPane.Item href="#first" icon={<MenuIcon />}>
                First item
              </NavigationPane.Item>
              <NavigationPane.Item
                badge={3}
                badgeLabel="3 new"
                href="#second"
                icon={<MoreIcon />}
              >
                Second item
              </NavigationPane.Item>
              <NavigationPane.Section title="Headline">
                <NavigationPane.Item
                  href="#third"
                  icon={<PlusIcon />}
                  trailing="+01"
                >
                  Third item
                </NavigationPane.Item>
              </NavigationPane.Section>
            </NavigationPane>
          </Section>

          {/* oxlint-disable typescript/no-deprecated -- deprecated, and shown under each scheme for as long as it ships */}

          <Section
            description="The same destinations down the leading edge, collapsed and expanded, on the surface role a scheme sets."
            title="NavigationRail"
          >
            <div {...stylex.props(styles.rails)}>
              <NavigationRail aria-label="Second label" selectedRoute="#first">
                <NavigationRail.Item href="#first" icon={<MenuIcon />}>
                  First item
                </NavigationRail.Item>
                <NavigationRail.Item href="#second" icon={<MoreIcon />}>
                  Second item
                </NavigationRail.Item>
              </NavigationRail>
              <NavigationRail
                aria-label="Third label"
                isExpanded
                selectedRoute="#first"
              >
                <NavigationRail.Item href="#first" icon={<MenuIcon />}>
                  First item
                </NavigationRail.Item>
                <NavigationRail.Item href="#second" icon={<MoreIcon />}>
                  Second item
                </NavigationRail.Item>
              </NavigationRail>
            </div>
          </Section>

          <Section
            description="The route you are on sits on a container of its own, and each depth indents by the caret's own width."
            title="NavigationTree"
          >
            <Card padding="none" variant="outlined">
              <NavigationTree aria-label="Label" selectedRoute="#second">
                <NavigationTree.Item
                  href="#first"
                  id="first"
                  label="First item"
                >
                  <NavigationTree.Item
                    href="#second"
                    id="second"
                    label="Second item"
                  />
                </NavigationTree.Item>
                <NavigationTree.Item
                  href="#third"
                  id="third"
                  label="Third item"
                />
              </NavigationTree>
            </Card>
          </Section>
          {/* oxlint-enable typescript/no-deprecated */}

          <Section
            description="The selected tab's label and the 3px indicator under it are ink, the other labels ink-muted, over a divider hairline, so a scheme reaches the bar through ink, ink-muted and divider and never through the accent. Each icon takes its tab's own colour."
            title="Tabs"
          >
            <Tabs defaultSelectedKey="First item">
              <Tabs.List>
                {TABS.map((tab) => (
                  <Tabs.Tab id={tab} key={tab}>
                    {tab}
                  </Tabs.Tab>
                ))}
              </Tabs.List>
              {TABS.map((tab) => (
                <Tabs.Panel key={tab} {...stylex.props(styles.panel)} id={tab}>
                  <Text tone="muted" variant="bodyMedium">
                    Supporting line
                  </Text>
                </Tabs.Panel>
              ))}
            </Tabs>
            <Tabs defaultSelectedKey="First item">
              <Tabs.List aria-label="Label">
                {TABS.map((tab) => (
                  <Tabs.Tab icon={<CircleIcon />} id={tab} key={tab}>
                    {tab}
                  </Tabs.Tab>
                ))}
              </Tabs.List>
            </Tabs>
          </Section>

          <GroupHeading title="Layout" />

          <Section
            description="It lays down a measure and a gutter and paints nothing, so what a scheme reaches here is the spacing. The page itself runs inside one."
            title="Container"
          >
            <Container maxInlineSize="360px">
              <Placeholder>
                The container centres its content on the measure it is given,
                and pads it by the margin the window's size asks for.
              </Placeholder>
            </Container>
          </Section>

          <Section
            description="A list track beside a detail track, laid down and painted by neither, so what a scheme reaches is the spacing between them. The dashed outline is the page's own."
            title="ListDetail"
          >
            <ListDetail detail={<DetailPane />} list={<ListPane />} />
          </Section>

          <Section
            description="One direction, one gap off the spacing scale, and nothing painted, so what a scheme reaches is the step between the boxes. The dashed outlines are the page's own."
            title="Stack"
          >
            <Stack direction="row" gap="md">
              <Placeholder>First item</Placeholder>
              <Placeholder>Second item</Placeholder>
              <Placeholder>Third item</Placeholder>
            </Stack>
          </Section>

          <Section
            description="The main pane takes what the supporting pane leaves from expanded up, and the whole of the width below that. It lays down tracks and paints nothing; the dashed outlines are the page's own."
            title="SupportingPane"
          >
            <SupportingPane
              main={<MainContent />}
              supporting={<SupportingContent />}
            />
          </Section>
        </Stack>
      </Container>
    </div>
  )
}

function SupportingContent() {
  return (
    <div {...stylex.props(styles.paneOutline)}>
      <Stack gap="sm">
        <Text variant="titleMedium">Headline</Text>
        <Text tone="muted" variant="bodySmall">
          Supporting line
        </Text>
      </Stack>
    </div>
  )
}

export type { ShowcaseProps }

export default Showcase
