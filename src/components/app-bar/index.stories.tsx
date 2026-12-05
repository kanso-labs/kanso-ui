import type { Meta, StoryObj } from '@storybook/react-vite'

import * as stylex from '@stylexjs/stylex'
import { expect, waitFor } from 'storybook/test'

import type { AppBarProps } from '.'

import AppBar from '.'
import {
  COLLAPSED_BLOCK_SIZE,
  useAppBarScroll,
} from '../../hooks/useAppBarScroll'
import { colors, radii, spacing } from '../../tokens/design.tokens.stylex'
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
    // What keeps the collapse from flickering, and the one thing a pinned
    // page head asks of the container it scrolls in. Without it the
    // browser answers the bar giving its height back by moving the scroll
    // offset the same distance, which is the offset `collapsed` was derived
    // from — so it lands back under the threshold and the two take turns.
    overflowAnchor: 'none',
    overflowY: 'auto',
  },
  stack: {
    display: 'flex',
    flexDirection: 'column',
    gap: spacing.lg,
  },
})

// How far the page scrolls before the bar collapses. The figure is the call
// site's to choose, and no figure makes the bar stable on its own — see
// `overflowAnchor` on the scroller above, and the short-page rule
// `useAppBarScroll` applies.
const COLLAPSE_AFTER = 24

// How many paragraphs each scrolling page holds. The short one overflows its
// 320px panel by less than COLLAPSE_AFTER plus the 106px a large bar with a
// subtitle gives back, which is the page the bar used to flicker on.
const LONG_PAGE = 12
const SHORT_PAGE = 6

/**
 * The bar's height once the page is scrolled to `top`, its transition
 * finished, and every scroll that answers it reported.
 */
async function heightAt(bar: HTMLElement, scroller: HTMLElement, top: number) {
  scroller.scrollTop = top
  await nextFrame()
  for (const animation of bar.getAnimations()) {
    animation.finish()
  }
  await nextFrame()
  await nextFrame()
  return bar.getBoundingClientRect().height
}

/** The next frame, by which a scroll the story set has been reported. */
async function nextFrame() {
  await new Promise((resolve) => {
    requestAnimationFrame(resolve)
  })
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

function ScrollingPage({ paragraphs }: { paragraphs: number }) {
  // Both props come off one hook, because both answer the same scroll.
  const { collapsed, onScroll, ref, scrolled } = useAppBarScroll({
    collapseAfter: COLLAPSE_AFTER,
  })

  return (
    <div {...stylex.props(styles.scroller)} onScroll={onScroll}>
      {/* Pinned inside this panel, which is the scroll container it needs. */}
      <AppBar
        collapsed={collapsed}
        headline="Headline"
        leading={LEADING}
        pinned
        ref={ref}
        scrolled={scrolled}
        size="lg"
        subtitle="Supporting line"
        trailing={TRAILING}
      />
      <div {...stylex.props(styles.scrollBody)}>
        {Array.from({ length: paragraphs }, (_, index) => (
          <Text key={index} render={PARAGRAPH} tone="muted">
            Supporting line. Scroll this panel to watch the bar give its height
            back to the page.
          </Text>
        ))}
      </div>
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
    kicker: { control: 'text' },
    subtitle: { control: 'text' },
  },
  component: AppBar,
  title: 'Components/AppBar',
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
// Collapsing reaches it by scrolling.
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

// The one story that has to be driven rather than described: both props are
// controlled, so what a reader needs to see is the wiring, not the states.
// The play scrolls the panel past the threshold and checks the bar has
// collapsed to the top bar's height and drawn its divider, so the
// story opens collapsed and its snapshot is of a scrolled page.
const Collapsing: Story = {
  play: async ({ canvas }) => {
    const bar = canvas.getByRole('banner')
    const scroller = bar.parentElement
    if (scroller === null) {
      throw new Error('expected the bar to sit in its scroll container')
    }

    // The update a scroll causes can land frames after the scroll is
    // reported — three frames on still read the expanded bar — so the bar is
    // asked again until it has collapsed, with whatever it is animating run
    // to its end each time.
    const { backgroundImage } = getComputedStyle(bar)
    scroller.scrollTop = 200
    await waitFor(async () => {
      for (const animation of bar.getAnimations()) {
        animation.finish()
      }
      await expect(bar.getBoundingClientRect().height).toBe(
        COLLAPSED_BLOCK_SIZE,
      )
      await expect(getComputedStyle(bar).backgroundImage).not.toBe(
        backgroundImage,
      )
    })
  },
  render: () => <ScrollingPage paragraphs={LONG_PAGE} />,
}

// A page too short to stay scrolled past the threshold once the bar has
// collapsed, so the bar stays expanded rather than collapsing and being
// pulled back open on the next scroll. The play steps down the page and
// checks the bar's height changes at most once.
const ShortPage: Story = {
  play: async ({ canvas }) => {
    const bar = canvas.getByRole('banner')
    const scroller = bar.parentElement
    if (scroller === null) {
      throw new Error('expected the bar to sit in its scroll container')
    }

    const heights: number[] = []
    for (let step = 1; step <= 6; step += 1) {
      // oxlint-disable-next-line no-await-in-loop -- inherently sequential
      heights.push(await heightAt(bar, scroller, step * 20))
    }

    const changes = heights.filter(
      (height, index) => index > 0 && height !== heights[index - 1],
    )
    await expect(changes.length).toBeLessThanOrEqual(1)
  },
  render: () => <ScrollingPage paragraphs={SHORT_PAGE} />,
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
  Web,
}

export default meta
