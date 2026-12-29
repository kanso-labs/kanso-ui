import type { Meta, StoryObj } from '@storybook/react-vite'

import * as stylex from '@stylexjs/stylex'
import { expect, waitFor } from 'storybook/test'

import type { AppBarProps } from '.'

import AppBar from '.'
import { COLLAPSED_BLOCK_SIZE } from '../../hooks/useAppBarScroll'
import { ThemeScope } from '../../theme-scope'
import { colors, radii, spacing } from '../../tokens/design.tokens.stylex'
import Button from '../button'
import Container from '../container'
import IconButton from '../icon-button'
import Link from '../link'
import SearchField from '../search-field'
import Text from '../text'

// The measure the page under the bar runs at, and the gutter Container pads
// it with from a medium window up. Both are the call site's, which is the
// whole point: the bar is told them rather than assuming Kanso's 16px. The
// gutter is the spacing token itself rather than its default figure, so a
// scheme that changes the scale moves the bar and the page together.
const PAGE_MEASURE = '520px'
const PAGE_GUTTER = spacing.xl

const PARAGRAPH = <p />

// Glyphs drawn inline: IconButton takes whatever the call site hands it.
// At 24px, which the bar's layout centres in each button's target.
// The back arrow points the way the reader came, so a right-to-left locale
// turns it over along with the bar's layout.
const glyph = stylex.create({
  back: {
    transform: { ':dir(rtl)': 'scaleX(-1)', default: null },
  },
})

const BackIcon = () => (
  <svg
    aria-hidden="true"
    {...stylex.props(glyph.back)}
    fill="none"
    height="24"
    stroke="currentColor"
    strokeLinecap="round"
    strokeLinejoin="round"
    strokeWidth="2"
    viewBox="0 0 24 24"
    width="24"
  >
    <path d="M19 12H5M12 19l-7-7 7-7" />
  </svg>
)

const AddIcon = () => (
  <svg
    aria-hidden="true"
    fill="none"
    height="1em"
    stroke="currentColor"
    strokeLinecap="round"
    strokeLinejoin="round"
    strokeWidth="2"
    viewBox="0 0 24 24"
    width="1em"
  >
    <path d="M12 5v14M5 12h14" />
  </svg>
)

const EditIcon = () => (
  <svg
    aria-hidden="true"
    fill="none"
    height="24"
    stroke="currentColor"
    strokeLinecap="round"
    strokeLinejoin="round"
    strokeWidth="2"
    viewBox="0 0 24 24"
    width="24"
  >
    <path d="M4 20h4L19 9l-4-4L4 16v4zM13 7l4 4" />
  </svg>
)

const SearchIcon = () => (
  <svg
    aria-hidden="true"
    fill="none"
    height="24"
    stroke="currentColor"
    strokeLinecap="round"
    strokeWidth="2"
    viewBox="0 0 24 24"
    width="24"
  >
    <circle cx="11" cy="11" r="6" />
    <path d="M20 20l-4.5-4.5" />
  </svg>
)

const MoreIcon = () => (
  <svg
    aria-hidden="true"
    fill="currentColor"
    height="24"
    viewBox="0 0 24 24"
    width="24"
  >
    <circle cx="12" cy="5" r="2" />
    <circle cx="12" cy="12" r="2" />
    <circle cx="12" cy="19" r="2" />
  </svg>
)

const LEADING = (
  <IconButton aria-label="Back">
    <BackIcon />
  </IconButton>
)

// One German word, as wide as a headline gets without a space to break at.
const LONG_WORD = 'Unterstützungszeilenüberschrift'

// A kicker naming the parent a detail screen opened from, as a link back.
const PARENT = <Link href="#parent">Parent</Link>

const TRAILING = (
  <IconButton aria-label="More">
    <MoreIcon />
  </IconButton>
)

// As many actions as a bar usually carries, which is what used to leave a
// page head's headline a third of a narrow window.
const ACTIONS = (
  <>
    <IconButton aria-label="Edit">
      <EditIcon />
    </IconButton>
    <IconButton aria-label="Search">
      <SearchIcon />
    </IconButton>
    <IconButton aria-label="More">
      <MoreIcon />
    </IconButton>
  </>
)

// Two actions, which with Back leave a phone's top bar room for a figure.
const TWO_ACTIONS = (
  <>
    <IconButton aria-label="Search">
      <SearchIcon />
    </IconButton>
    <IconButton aria-label="More">
      <MoreIcon />
    </IconButton>
  </>
)

// An action that is its icon alone once the bar has collapsed.
const ADD_ITEM = (
  <Button collapsesLabel icon={<AddIcon />} variant="accent">
    Add item
  </Button>
)

// A labelled action before two others, which leaves a narrow bar's figure no
// room until it gives up its label.
const LABELLED_ACTION = (
  <>
    {ADD_ITEM}
    {TWO_ACTIONS}
  </>
)

const styles = stylex.create({
  // A frame around each sample, so a bar's own surface is legible against the
  // page rather than blending into it.
  frame: {
    borderColor: colors.outlineVariant,
    borderRadius: radii.md,
    borderStyle: 'solid',
    borderWidth: '1px',
    overflow: 'hidden',
  },
  // Block spacing only. The measure and the gutter under the bar are
  // Container's, which is the pairing the page-alignment story is about.
  measured: {
    paddingBlock: spacing.lg,
  },
  // Narrow enough to force the headline to wrap, which a page head grows
  // to hold.
  narrow: {
    inlineSize: '320px',
  },
  // As wide as a list beside an open screen.
  pane: {
    inlineSize: '360px',
    maxInlineSize: '100%',
  },
  sample: {
    display: 'flex',
    flexDirection: 'column',
    gap: spacing.xs,
  },
  // The scrolling demo's body, long enough that the bar has somewhere to
  // collapse into.
  scrollBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: spacing.md,
    padding: spacing.lg,
  },
  scroller: {
    blockSize: '320px',
    overflowY: 'auto',
    // The height of the bar once collapsed, which covers that much of what
    // scrolls: an anchor, and focus moving back up the page, stop clear of it.
    scrollPaddingBlockStart: '56px',
  },
  stack: {
    display: 'flex',
    flexDirection: 'column',
    gap: spacing.lg,
  },
})

// The type a page head and its top bar are set in, at twice its size.
const LARGE_TEXT = {
  '--kui-typography-t-body-small-line-height': '40px',
  '--kui-typography-t-body-small-size': '28px',
  '--kui-typography-t-display-line-height': '104px',
  '--kui-typography-t-display-size': '88px',
  '--kui-typography-t-headline-line-height': '80px',
  '--kui-typography-t-headline-size': '68px',
  '--kui-typography-t-section-line-height': '56px',
  '--kui-typography-t-section-size': '44px',
}

const FIGURE_HEADLINE = 'A headline that holds $1,245.32 overall'

// How many paragraphs each scrolling page holds. The short one overflows its
// 320px panel by less than the 106px of a large bar's page head with a
// subtitle.
const LONG_PAGE = 12
const SHORT_PAGE = 5

/** The next frame, by which a scroll the story set has been reported. */
async function nextFrame() {
  await new Promise((resolve) => {
    requestAnimationFrame(resolve)
  })
}

/** The bar and what scrolls it, for a play to drive. */
function pageOf(bar: HTMLElement) {
  const scroller = bar.parentElement
  const content = bar.nextElementSibling
  if (scroller === null || content === null) {
    throw new Error('expected the bar to sit in its scroll container')
  }
  const topOf = (element: Element) =>
    element.getBoundingClientRect().top - scroller.getBoundingClientRect().top
  return {
    /** Scrolls to `offset`, and reads what the reader then sees. */
    at: async (offset: number) => {
      scroller.scrollTop = offset
      await nextFrame()
      await nextFrame()
      return {
        content: topOf(content),
        end: topOf(bar) + bar.getBoundingClientRect().height,
        offset: scroller.scrollTop,
      }
    },
  }
}

/** Rests each page at the place on the headline's way its label names. */
async function restOnTheWay(canvasElement: HTMLElement) {
  for (const section of canvasElement.querySelectorAll('section')) {
    const bar = section.querySelector('header')
    const headline = section.querySelector('h1')
    const title = section.querySelector('[inert] > div')
    if (bar === null || headline === null || title === null) {
      throw new Error('expected each section to hold a page')
    }
    const offsetOf = (name: string) =>
      Number.parseFloat(bar.style.getPropertyValue(`--app-bar-${name}`)) || 0
    const dock = offsetOf('dock-from')
    const isThere = section.ariaLabel === THERE
    // The page's own subtitle goes a little later than the headline docks.
    const there = Math.ceil(Math.max(dock, offsetOf('subtitle-to')))
    // Where the top bar's foot goes through the first line, which shrinks
    // towards its baseline.
    const { bottom, height, top } = headline.getBoundingClientRect()
    const line = Number.parseFloat(getComputedStyle(headline).lineHeight)
    const lines = Math.max(1, Math.round(height / line))
    const crossing =
      top +
      ((bottom - top) / lines) * 0.6 -
      bar.getBoundingClientRect().top -
      COLLAPSED_BLOCK_SIZE
    // oxlint-disable-next-line no-await-in-loop -- inherently sequential
    await pageOf(bar).at(
      isThere ? there : section.ariaLabel === CROSSING ? crossing : dock / 2,
    )
    if (isThere) {
      const side = getComputedStyle(bar).direction === 'rtl' ? 'right' : 'left'
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      await expect(headline.getBoundingClientRect()[side]).toBeCloseTo(
        title.getBoundingClientRect()[side],
        0,
      )
    }
  }
}

function Sample({ label, ...props }: AppBarProps & { label: string }) {
  return (
    <div {...stylex.props(styles.sample)}>
      <div {...stylex.props(styles.frame)}>
        <AppBar {...props} />
      </div>
      <Text tone="muted" variant="labelSmall">
        {label}
      </Text>
    </div>
  )
}

// The bar is `pinned` in the element that scrolls and nothing else is wired:
// no scroll handler, and no state.
function ScrollingPage({
  paragraphs,
  ...bar
}: AppBarProps & { paragraphs: number }) {
  return (
    <div {...stylex.props(styles.scroller)}>
      <AppBar
        headline="Headline"
        leading={LEADING}
        pinned
        size="lg"
        subtitle="Supporting line"
        trailing={TRAILING}
        {...bar}
      />
      <div {...stylex.props(styles.scrollBody)}>
        {Array.from({ length: paragraphs }, (_, index) => (
          <Text key={index} render={PARAGRAPH} tone="muted">
            Supporting line. Scroll this panel to watch the page carry the
            headline away and the top bar take it over.
          </Text>
        ))}
      </div>
    </div>
  )
}

const ON_ITS_WAY = 'On its way'
const CROSSING = 'Half under the top bar'
const THERE = 'In the top bar'
const BOTH = [ON_ITS_WAY, THERE]
const FROM_CROSSING = [CROSSING, THERE]

// The headline half way to the top bar, and as it comes to rest there, before
// the title takes over. Sections, for the reason `CollapsedHeadline` gives.
function OnTheWay({
  places = BOTH,
  ...props
}: AppBarProps & { places?: string[] }) {
  return (
    <div {...stylex.props(styles.pane, styles.stack)}>
      {places.map((label) => (
        <section aria-label={label} key={label}>
          <ScrollingPage
            paragraphs={LONG_PAGE}
            size="md"
            subtitle={undefined}
            {...props}
          />
        </section>
      ))}
    </div>
  )
}

const meta = {
  // Set to what they default to anyway, so Controls draws each as a switch
  // rather than a button that has to be pressed before it is one.
  args: {
    collapsed: false,
    headline: 'Headline',
    leading: LEADING,
    scrolled: false,
    trailing: TRAILING,
  },
  // Nodes, which Controls cannot write in general, but a kicker and a
  // subtitle are each a line of text.
  argTypes: {
    collapsedHeadline: { control: 'text' },
    kicker: { control: 'text' },
    subtitle: { control: 'text' },
  },
  component: AppBar,
  title: 'Navigation/AppBar',
} satisfies Meta<typeof AppBar>

type Story = StoryObj<typeof meta>

const Default: Story = {}

// Kanso's page head under the phone's top bar, which a snapshot of the
// default never reaches: the date line, the headline in `t-display` and a
// subtitle.
const Large: Story = {
  args: {
    kicker: 'Supporting line',
    size: 'lg',
    subtitle: 'Supporting line',
  },
}

// Kanso's web app bar: one 64px row on paper with a divider below, the name
// at the start, the search centred between the ends, and the actions at the
// end. Every size draws this one row. The name is plain text rather than a
// heading, since the page's title is the page's own `h1`.
const Web: Story = {
  args: {
    leading: undefined,
    search: <SearchField label="Search" placeholder="Search" />,
    variant: 'web',
  },
}

// The three sizes, each with a subtitle. `sm` is the 56px top bar and stacks
// the two lines between its slots; `md` and `lg` add Kanso's page head under
// the slots, in `t-headline` and `t-display`, and grow to 150px and 162px to
// hold them.
const Sizes: Story = {
  render: () => (
    <div {...stylex.props(styles.stack)}>
      <Sample
        headline="Headline"
        label="sm"
        leading={LEADING}
        subtitle="Supporting line"
        trailing={TRAILING}
      />
      {/* Sections, so each bar after the first heads its own content rather
          than adding a banner landmark to the page. */}
      <section>
        <Sample
          headline="Headline"
          label="md"
          leading={LEADING}
          size="md"
          subtitle="Supporting line"
          trailing={TRAILING}
        />
      </section>
      <section>
        <Sample
          headline="Headline"
          label="lg"
          leading={LEADING}
          size="lg"
          subtitle="Supporting line"
          trailing={TRAILING}
        />
      </section>
    </div>
  ),
}

// Kanso's date line over the headline in a page head, as text and as a link
// back to the parent screen, each bar growing by its line, and a collapsed
// bar, which drops it and keeps the headline alone.
const Kicker: Story = {
  render: () => (
    <div {...stylex.props(styles.stack)}>
      <Sample
        headline="Headline"
        kicker="Kicker"
        label="md, with a kicker"
        leading={LEADING}
        size="md"
        trailing={TRAILING}
      />
      {/* Sections, so each bar after the first heads its own content rather
          than adding a banner landmark to the page. */}
      <section>
        <Sample
          headline="Headline"
          kicker="Kicker"
          label="lg, with a kicker and a subtitle"
          leading={LEADING}
          size="lg"
          subtitle="Supporting line"
          trailing={TRAILING}
        />
      </section>
      <section>
        <Sample
          headline="Headline"
          kicker={PARENT}
          label="md, a kicker holding a link"
          leading={LEADING}
          size="md"
          trailing={TRAILING}
        />
      </section>
      <section>
        <Sample
          collapsed
          headline="Headline"
          kicker="Kicker"
          label="md, collapsed"
          leading={LEADING}
          size="md"
          trailing={TRAILING}
        />
      </section>
    </div>
  ),
}

// A phone bar once content has scrolled beneath it, held still: the web
// bar's divider drawn under it, with no change of fill and no shadow.
// A pinned page head draws it by itself, as Collapsing shows.
const Scrolled: Story = {
  args: {
    scrolled: true,
  },
}

// A bar beside another bar, or under a page heading of its own, lowers its
// headline in the outline. It draws exactly what Default does, so Chromatic
// takes no snapshot of it; the play checks the level instead.
const HeadingLevel: Story = {
  args: {
    headingLevel: 2,
  },
  parameters: { chromatic: { disableSnapshot: true } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('heading', { level: 2, name: 'Headline' }),
    ).toBeVisible()
  },
}

// `align="center"` is deprecated — Kanso's bars start their text at the
// start — and a development build says so once. It still centres the text
// on the bar rather than in the room the slots leave, which the Default
// story's two equal slots cannot show: the two only part when the sides
// differ. A leading slot alone, a back
// button against three actions, and a headline too long for the middle,
// which moves off it as far as the wider side needs rather than running
// under a slot, and takes one line cut short with an ellipsis rather than
// wrapping into a column in the middle of the bar.
const CenterAligned: Story = {
  render: () => (
    <div {...stylex.props(styles.stack)}>
      <Sample
        align="center"
        headline="Headline"
        label="sm, a leading slot alone"
        leading={LEADING}
      />
      <section>
        <Sample
          align="center"
          headline="Headline"
          label="sm, a leading slot against three actions"
          leading={LEADING}
          trailing={ACTIONS}
        />
      </section>
      <section {...stylex.props(styles.narrow)}>
        <Sample
          align="center"
          headline="A headline long enough to need more than one line"
          label="sm, in a narrow window, with three actions"
          leading={LEADING}
          trailing={ACTIONS}
        />
      </section>
      <section>
        <Sample
          align="center"
          headline="Headline"
          label="lg, a leading slot alone"
          leading={LEADING}
          size="lg"
          subtitle="Supporting line"
        />
      </section>
    </div>
  ),
}

// The state a page head collapses into, held still and with nothing
// scrolled under it: the top bar's 56px, with the headline in `t-section`
// and the subtitle both kept. Collapsing reaches the same height by
// scrolling its page, which draws the divider as well.
const Collapsed: Story = {
  args: {
    collapsed: true,
    size: 'lg',
    subtitle: 'Supporting line',
  },
}

// A page head following its page: it leaves with the content right under it,
// the headline travels to the top bar as it goes, and the divider comes in
// last. The play scrolls part of the way, then past the end, so the story
// opens collapsed and its snapshot is of a scrolled page.
const Collapsing: Story = {
  play: async ({ canvas }) => {
    const bar = canvas.getByRole('banner')
    const page = pageOf(bar)
    const rest = await page.at(0)

    const part = await page.at(50)
    await expect(part.end).toBeCloseTo(rest.end - 50, 0)
    await expect(part.content).toBeCloseTo(part.end, 0)

    const past = await page.at(200)
    await expect(past.end).toBeCloseTo(COLLAPSED_BLOCK_SIZE, 0)
    await expect(getComputedStyle(bar, '::after').opacity).toBe('1')
  },
  render: () => <ScrollingPage paragraphs={LONG_PAGE} />,
}

// A headline that holds a figure, on a page at its top and on one that is
// scrolled. One line of the top bar has no room for the whole headline and
// would cut the figure off, so `collapsedHeadline` gives it the figure alone.
// Both headings are still named by the whole headline.
const CollapsedHeadline: Story = {
  play: async ({ canvas }) => {
    const [, bar] = canvas.getAllByRole('heading').map((title) => {
      const header = title.closest('header')
      if (header === null) {
        throw new Error('expected the heading to be in a bar')
      }
      return header
    })
    const past = await pageOf(bar).at(400)
    await expect(past.end).toBeCloseTo(COLLAPSED_BLOCK_SIZE, 0)
    await expect(
      canvas.getAllByRole('heading', { name: FIGURE_HEADLINE }),
    ).toHaveLength(2)
  },
  render: () => (
    <div {...stylex.props(styles.narrow, styles.stack)}>
      {/* Sections, so each bar heads its own content rather than adding a
          banner landmark to the page. */}
      {['At its top', 'Scrolled'].map((label) => (
        <section aria-label={label} key={label}>
          <ScrollingPage
            collapsedHeadline="$1,245.32"
            headline={FIGURE_HEADLINE}
            paragraphs={LONG_PAGE}
            subtitle={undefined}
            trailing={TWO_ACTIONS}
          />
        </section>
      ))}
    </div>
  ),
}

// Beside a wide button the figure has no room even in the smallest type. The
// bar shows its headline then, cut as any title is, since a figure cut short
// reads as another figure.
const CollapsedHeadlineTooWide: Story = {
  play: async ({ canvas }) => {
    const bar = canvas.getByRole('banner')
    await pageOf(bar).at(400)
    await expect(
      bar.querySelector('[inert]')?.firstElementChild?.textContent,
    ).toBe(FIGURE_HEADLINE)
  },
  render: () => (
    <div {...stylex.props(styles.narrow)}>
      <ScrollingPage
        collapsedHeadline="US$ 1,245.32"
        headline={FIGURE_HEADLINE}
        paragraphs={LONG_PAGE}
        subtitle={undefined}
        trailing={
          <>
            <Button>Add item</Button>
            {TWO_ACTIONS}
          </>
        }
      />
    </div>
  ),
}

// A button with `collapsesLabel`, on a page at its top and on one that is
// scrolled. The bar takes its label away with the headline and gives it back
// at the top, so the figure has the room the label took. It is one button
// with one name in both.
const CollapsesLabel: Story = {
  play: async ({ canvas }) => {
    const [first, second] = canvas.getAllByRole('button', { name: 'Add item' })
    const bar = second.closest('header')
    if (bar === null) {
      throw new Error('expected the button to be in a bar')
    }
    await pageOf(bar).at(400)
    // The motion is the button's own, and has a time rather than an offset.
    await waitFor(async () => {
      await expect(second.getBoundingClientRect().width).toBeCloseTo(40, 0)
    })
    await expect(first.getBoundingClientRect().width).toBeGreaterThan(100)
    const [title] = bar.querySelectorAll('[inert] > div')
    await waitFor(async () => {
      for (const part of [title, title.parentElement ?? title]) {
        // oxlint-disable-next-line no-await-in-loop -- inherently sequential
        await expect(getComputedStyle(part).opacity).toBe('1')
      }
    })
    await expect(title.textContent).toBe('$1,245.32')
  },
  render: () => (
    <div {...stylex.props(styles.pane, styles.stack)}>
      {['At its top', 'Scrolled'].map((label) => (
        <section aria-label={label} key={label}>
          <ScrollingPage
            collapsedHeadline="$1,245.32"
            headline={FIGURE_HEADLINE}
            paragraphs={LONG_PAGE}
            subtitle={undefined}
            trailing={LABELLED_ACTION}
          />
        </section>
      ))}
    </div>
  ),
}

// A page that scrolls less than its page head is tall takes the bar with it
// as far as it goes. The page keeps its length throughout, so nothing pulls
// the bar back open.
const ShortPage: Story = {
  play: async ({ canvas }) => {
    const page = pageOf(canvas.getByRole('banner'))
    const rest = await page.at(0)

    for (let step = 1; step <= 6; step += 1) {
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      const now = await page.at(step * 20)
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      await expect(now.end).toBeCloseTo(rest.end - now.offset, 0)
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      await expect(now.content).toBeCloseTo(now.end, 0)
    }
  },
  render: () => <ScrollingPage paragraphs={SHORT_PAGE} />,
}

// The headline of a page on its way to the top bar: it leaves with the page,
// shrinks and slides beside Back, and comes to rest where the title of the top
// bar is, which takes over there. Two pages, held at two places on that way.
const Travelling: Story = {
  play: async ({ canvasElement }) => {
    await restOnTheWay(canvasElement)
  },
  render: () => <OnTheWay size="lg" />,
}

// A headline of two lines shrinks as one block, and its first line is what
// comes to rest. The top bar has one line and cuts the headline at its end, so
// the two fade across there, before the second line reaches the bar's foot.
const TravellingTwoLines: Story = {
  play: async ({ canvasElement }) => {
    await restOnTheWay(canvasElement)
  },
  render: () => (
    <OnTheWay
      headline="A headline that needs two lines"
      trailing={TWO_ACTIONS}
    />
  ),
}

// One line in the page head that is still too long for the top bar fades where
// the actions begin, as it shrinks. The title that takes over is cut there.
const TravellingTooLong: Story = {
  play: async ({ canvasElement }) => {
    await restOnTheWay(canvasElement)
  },
  render: () => <OnTheWay headline="Headline in full" trailing={ACTIONS} />,
}

// The same in the narrowest window, as the first line comes up into the top
// bar: its letters are whole over the bar's foot, and thin out at the actions.
const TravellingTooLongNarrow: Story = {
  play: async ({ canvasElement }) => {
    await restOnTheWay(canvasElement)
  },
  render: () => (
    <div {...stylex.props(styles.narrow)}>
      <OnTheWay
        headline="A headline of more than one line"
        places={FROM_CROSSING}
        trailing={ACTIONS}
      />
    </div>
  ),
}

// The kicker fades as the top bar covers it. The subtitle goes under the top bar,
// and the top bar's own comes in where it does.
const TravellingWithSupportingLines: Story = {
  play: async ({ canvasElement }) => {
    await restOnTheWay(canvasElement)
  },
  render: () => <OnTheWay kicker="Kicker" subtitle="Supporting line" />,
}

// A label takes the title's place until the page is scrolled. The headline
// stays there until the label has gone and the title is drawn.
const TravellingWithAction: Story = {
  play: async ({ canvasElement }) => {
    await restOnTheWay(canvasElement)
  },
  render: () => <OnTheWay trailing={ADD_ITEM} />,
}

// Right to left the headline starts at the right, and so does the title.
const TravellingRightToLeft: Story = {
  play: async ({ canvasElement }) => {
    await restOnTheWay(canvasElement)
  },
  render: () => (
    <div dir="rtl">
      <OnTheWay trailing={TWO_ACTIONS} />
    </div>
  ),
}

// Both ends are read from the page, so they meet at any size of text.
const TravellingLargeText: Story = {
  play: async ({ canvasElement }) => {
    await restOnTheWay(canvasElement)
  },
  render: () => (
    <ThemeScope theme={LARGE_TEXT}>
      <OnTheWay headline="Item" subtitle="Supporting line" />
    </ThemeScope>
  ),
}

// Its own story because the heights are minimums rather than fixed: in a window
// too narrow for the headline the bar grows to a second line instead of cutting
// it off. A page head wraps it against its whole width, in the row under the
// slots, so a bar carrying three actions gives its headline as much room as
// one carrying none. A word wider than the room breaks too, hyphenated in the
// language the page is in, rather than running under the trailing slot.
const LongHeadline: Story = {
  render: () => (
    <div {...stylex.props(styles.narrow, styles.stack)}>
      <Sample
        headline="A headline long enough to need more than one line"
        label="lg, in a narrow window"
        leading={LEADING}
        size="lg"
      />
      {/* A section, so this bar and the next are each a header of their
          own content rather than more banner landmarks on the page. */}
      <section>
        <Sample
          headline="A headline long enough to need more than one line"
          label="lg, with three actions"
          leading={LEADING}
          size="lg"
          subtitle="Supporting line"
          trailing={ACTIONS}
        />
      </section>
      <section lang="de">
        <Sample
          headline={LONG_WORD}
          label="sm, one word wider than the room, in German"
          leading={LEADING}
          trailing={TRAILING}
        />
      </section>
    </div>
  ),
}

// Its own story because the comparison is with the page beneath the bar. Given
// the page's measure and gutter, the headline starts where the page's text does
// and a leading slot puts the icon there instead.
const PageAlignment: Story = {
  render: () => (
    // A section rather than a div: a bar is a header, and one outside
    // sectioning content is a banner landmark, of which a page may have one.
    <section {...stylex.props(styles.stack)}>
      <div {...stylex.props(styles.frame)}>
        <AppBar
          contentInset={PAGE_GUTTER}
          contentMaxInlineSize={PAGE_MEASURE}
          headline="Headline"
          trailing={TRAILING}
        />
        <Container
          {...stylex.props(styles.measured)}
          maxInlineSize={PAGE_MEASURE}
        >
          <Text render={PARAGRAPH} tone="muted">
            Supporting line. This paragraph sits at the page's own measure and
            gutter, and the headline above starts on the same line.
          </Text>
        </Container>
      </div>
      <div {...stylex.props(styles.frame)}>
        <AppBar headline="Headline" trailing={TRAILING} />
        <Container
          {...stylex.props(styles.measured)}
          maxInlineSize={PAGE_MEASURE}
        >
          <Text render={PARAGRAPH} tone="muted">
            Supporting line. The same page under a bar left at Kanso's own 16px
            margin, which is where the two come apart.
          </Text>
        </Container>
      </div>
      <div {...stylex.props(styles.frame)}>
        <AppBar
          contentInset={PAGE_GUTTER}
          contentMaxInlineSize={PAGE_MEASURE}
          headline="Headline"
          leading={LEADING}
          trailing={TRAILING}
        />
        <Container
          {...stylex.props(styles.measured)}
          maxInlineSize={PAGE_MEASURE}
        >
          <Text render={PARAGRAPH} tone="muted">
            Supporting line. The same bar with a leading slot. The icon is what
            sits on the measure now, and the headline follows it.
          </Text>
        </Container>
      </div>
    </section>
  ),
}

export {
  CenterAligned,
  Collapsed,
  CollapsedHeadline,
  CollapsedHeadlineTooWide,
  CollapsesLabel,
  Collapsing,
  Default,
  HeadingLevel,
  Kicker,
  Large,
  LongHeadline,
  PageAlignment,
  Scrolled,
  ShortPage,
  Sizes,
  Travelling,
  TravellingLargeText,
  TravellingRightToLeft,
  TravellingTooLong,
  TravellingTooLongNarrow,
  TravellingTwoLines,
  TravellingWithAction,
  TravellingWithSupportingLines,
  Web,
}

export default meta
