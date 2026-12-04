'use client'

import type { ReactNode, RefAttributes } from 'react'
import type {
  ProgressBarRenderProps,
  ProgressBarProps as RACProgressBarProps,
} from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'
import { ProgressBar } from 'react-aria-components'

import type { IndicatorTone } from '../../indicator/styles'

import { warnDeprecated } from '../../deprecation'
import { IndicatorLabels, IndicatorLine } from '../../indicator'
import { indicatorStyles } from '../../indicator/styles'
import { mergeStatefulStyles } from '../../styles/merge'
import { colors, motion, radii } from '../../tokens/design.tokens.stylex'

// Kanso's ProgressIndicator page (`k-progress`, `k-spinner`): a bar, or a
// ring, for work the app is doing. The head row above it is Kanso's, shared
// with Meter through `src/indicator`: the label in `t-label` and `ink-muted`,
// and the value, when shown, in the mono face in `ink`.
//
// Kanso's bar is the default: a 4px track in `container` with 2px corners,
// and the bar in `accent` from its start for the value's share — see
// `KansoLine`. While the length of the work is unknown, a bar 40% of the
// track slides across it every 1.4s on the standard easing, Kanso's
// `k-slide`. Kanso's page draws no stop at the end and no gap after the bar,
// and the plain bar draws neither.
//
// Material Design's expressive forms are kept, as the owner asks, and opted
// into: `shape="wavy"` draws the active indicator as a wave, and `buffer`
// marks how far the work has loaded ahead of it. Either draws the line
// Material Design's progress indicators page draws, in Kanso's colours —
// the active indicator and the stop in `accent`, the track in `container` —
// with the page's 4dp gap either side of the track, and the rest of this
// header is about that line and the ring.
//
// The ring is Material Design's in Kanso's colours, and in Kanso's range:
// 40px for the flat ring and the wavy one alike, which is Kanso's spinner
// for a region, down to its 24px for a row, which `diameter` sets. While its
// work is unknown it turns over a full ring of `container`, as Kanso's
// spinner draws its arc on one.
//
// The determinate line is a row of those parts: the active indicator takes
// the value's share of what the stop and the gap before it leave, and the
// track takes the rest — see `activeAt` in src/indicator/styles.ts. The
// determinate ring is two arcs of one circle, cut by the dash pattern: the
// active arc runs from the top for its share of the circumference, and the
// track picks up past it and stops short of coming back round, leaving the
// line's 4dp between the arcs' round ends — see `arcsFor`.
//
// The indeterminate line keeps the same 4dp, as Compose's does: its track is
// the pieces the two bars leave before, between and after them, each the gap
// clear of the bar beside it and following it as it moves — see
// `primaryTravel` and `trackAfterPrimary`. The wavy line draws the same
// pieces under its wave, whose dashes are drawn where the flat bars are — see
// `primaryWaveOffset`.
//
// The animations are Material's own rather than something assembled from
// the motion tokens: an indeterminate indicator is a piece of choreography,
// and one written from scratch reads as a different component beside a
// Material app. Material Web and Angular Material both descend from the
// same implementation and agree on every number, so the numbers here are
// theirs — the line's two bars and their four keyframe sets, the buffer's
// scrolling dots, the ring's 1333ms arc, its four-arc cycle and its 1568ms
// rotation, and the 250ms and 500ms a determinate value moves over.
//
// Two things are decided differently, both after reading the two of them.
//
// The ring is one dashed arc rather than two halves. Material Web draws it
// as a pair of bordered half-circles, Angular as a pair of clipped SVG
// circles with a patch over the seam between them; both constructions exist
// to work around that split, and a single arc whose dash pattern is
// animated needs neither and shares its geometry with the determinate ring.
// The three effects it composes are still theirs: the arc grows and shrinks
// over the arc's duration, its start travels the circle over four of those,
// and the whole thing turns over the rotation's.
//
// Under `prefers-reduced-motion` the indicators do what Kanso's page says.
// A bar whose length is unknown stands still as the whole track, the wavy
// one included, since its sweeping bars and its wave are motion however
// slowly they go. Kanso's page draws that bar at 40% opacity; here it is at
// 66%, which is a departure: under reduced motion the still bar is all a
// sighted reader sees of the wait, and at 40% it is under 3:1 against the
// page in Kanso's light scheme (2.8:1), under the sample product colour
// (2.2:1) and under most demo schemes. 66% is the lowest whole percentage
// that clears 3:1 in all of them, Nordic being the one that needs it. The
// ring keeps turning, once every 2.4s, with its arc held at a quarter of the
// circle rather than growing and travelling, so it still says the work is
// going on without the arc's choreography: a ring that froze would stop
// saying it, and one caught at its short end reads as broken. The buffer's
// dots stop: they are drawn on a determinate line, whose value is what says
// the work is going on, so their movement tells a reader nothing and is only
// movement.
//
// The wavy shape draws the active indicator as a wave and leaves the track
// and the stop flat, as the page does. Its numbers are Material's own, from
// its Compose and Android components: on the line a 3dp amplitude, a 40dp
// wavelength and a 10dp row, with a 20dp wavelength while indeterminate; on
// the ring Material's 1.6dp amplitude and 15dp wavelength scaled from its
// 48dp ring to Kanso's 40px, rounded to a whole number of waves so the wave
// closes on itself. A determinate wave lies flat up to a tenth of the way
// and from 95% on, which is Material's rule too: a wave too short to hold a
// crest reads as a wobble, and one about to finish settles into the line it
// ends as.
//
// The wave is drawn over the flat drawing rather than in place of it, and
// the two are crossfaded as the value crosses those bounds. The flat drawing
// is also what a reader who has asked for reduced motion sees on a
// determinate line or a ring, since a wave is motion even standing still,
// and what a line wider than `WAVE_REACH` is drawn as. The line's wave is a
// path of that fixed length, cut to the value by a dash written against the
// row's own width in container query units, `100cqi`, so nothing has to
// measure the row before the wave can be drawn.
//
// React Aria's `ProgressBar` is the root: it carries the role, the value and
// its text, and reports the percentage and whether it is indeterminate as
// render state, which is what everything here is drawn from.

// The circle the arcs are cut from. The radius is the diameter less the
// stroke, halved, so the stroke sits inside the 40dp box rather than
// straddling its edge.
//
// The stroke scales with the ring, since it is drawn in the `viewBox`: a
// tenth of the diameter, so a 24px ring draws 2.4px where Kanso's 24px
// spinner draws 3. One ratio at every size keeps the ring the same shape
// wherever a `diameter` puts it, and the arc's contrast does not depend on
// its width.
//
// The thickness and the gap are the same 4dp the shared line is drawn at,
// written again rather than imported from `src/indicator/styles`: StyleX
// evaluates the values inside `stylex.create` and `stylex.keyframes` as it
// compiles, and will not follow an import to a module that is not a theme
// to reach one — an imported constant fails the transform outright.
const CIRCULAR_SIZE = 40
// The same value as a length, hoisted rather than built at the parameter.
// The compiler has no safe reordering for a template literal, so one written
// as a default parameter skips the whole component around it — which the
// panic threshold this lands beside turns into a build failure.
const CIRCULAR_SIZE_PX = `${CIRCULAR_SIZE}px`
const THICKNESS = 4
const GAP = 4
const RADIUS = (CIRCULAR_SIZE - THICKNESS) / 2
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

// Windows High Contrast and the rest of the forced-colours modes. Spelled
// here rather than imported, for the reason src/field/styles.ts records: the
// StyleX compiler resolves a constant across files only out of a `.stylex.ts`
// module, and the generated one holds design tokens rather than queries.
const FORCED_COLORS = '@media (forced-colors: active)'

// The ring's timings. The arc is 1333ms; a full cycle is four of them; and
// the rotation is the arc scaled by 360/306, which is the arc's start
// rotation plus the circle less the arc's size.
const ARC_MS = 1333
const CYCLE_MS = ARC_MS * 4
const ROTATE_MS = Math.round((ARC_MS * 360) / 306)
const RING_EASING = 'cubic-bezier(0.4, 0, 0.2, 1)'

// The line's own: 2s for an indeterminate pass, and the 250ms the buffer's
// dots take to scroll one pitch. What a determinate value moves over is the
// shared line's, since a meter moves the same way.
const INDETERMINATE_MS = 2000
const BUFFER_MS = 250

// The middles of the indeterminate line's two bars before they move, as
// shares of the row: each bar is a row wide, so its middle is half a row past
// where it starts — see `primaryBar` and `secondaryBar`. And how far a piece
// of the track reaches from the bar end it follows, which is the two rows the
// furthest a bar travels, so a piece always reaches the row's far end.
const PRIMARY_MIDDLE = -95.167
const SECONDARY_MIDDLE = -4.8889
const TRACK_REACH = 200

// What an indeterminate ring does under `prefers-reduced-motion`: Kanso's
// spinner, one turn every 2.4s, with the arc held at a quarter of the
// circle rather than growing, shrinking and travelling round it.
const REDUCED_TURN_MS = 2400
const REDUCED_ARC = '25 75'

// Kanso's indeterminate bar (`k-progress--indeterminate`): 40% of the track,
// sliding across it in 1.4s on the standard easing, from a bar's width
// before the track to two and a half after its start.
const SLIDE_MS = 1400
const SLIDE_SHARE = 40

// The still bar's opacity under reduced motion — see the comment at the top
// for why it is not Kanso's 40%.
const STILL_OPACITY = 0.66

// The wavy line: the wave's amplitude either side of the middle, its two
// wavelengths, and the row it is drawn in, which is the amplitude either side
// plus the stroke. `WAVE_REACH` is how far the wave runs, and a row wider
// than that draws flat. The easing is the shared line's, written again for
// the reason the thickness is.
const WAVE_AMPLITUDE = 3
const WAVE_WAVELENGTH = 40
const INDETERMINATE_WAVELENGTH = 20
const WAVE_HEIGHT = WAVE_AMPLITUDE * 2 + THICKNESS
const WAVE_REACH = 2048
const DETERMINATE_EASING = 'cubic-bezier(0.4, 0, 0.6, 1)'

// Where a determinate wave stands up and where it lies down again, as
// percentages of the way.
const WAVE_FROM = 10
const WAVE_UNTIL = 95

// The wavy ring: the box, the amplitude, and the circle the wave runs round,
// pulled in by the amplitude so its crests stay inside the box. Material
// draws it in a 48dp box with a 1.6dp amplitude and a 15dp wavelength;
// Kanso's range stops at 40px, so it is drawn in the flat ring's 40 with
// both scaled by the same 40/48, which keeps the wave's proportions. The
// wave count is the wavelength's share of that circle, rounded — eight.
const WAVY_SIZE = 40
const RING_AMPLITUDE = 1.3
const RING_WAVELENGTH = 12.5
const WAVY_RADIUS = (WAVY_SIZE - THICKNESS) / 2 - RING_AMPLITUDE
const WAVY_CIRCUMFERENCE = 2 * Math.PI * WAVY_RADIUS
const RING_WAVES = Math.round(WAVY_CIRCUMFERENCE / RING_WAVELENGTH)

const REDUCED_MOTION = '@media (prefers-reduced-motion: reduce)'
const TOO_WIDE = `@container (inline-size > ${WAVE_REACH}px)`

// The paths the waves are drawn along, built once.
const DETERMINATE_WAVE = linearWave(WAVE_WAVELENGTH)
const INDETERMINATE_WAVE = linearWave(INDETERMINATE_WAVELENGTH)
const RING_WAVE = ringWave()

// The two bars of the indeterminate line, translated and scaled at once.
const primaryTranslate = stylex.keyframes({
  '0%': { transform: 'translateX(0px)' },
  '20%': {
    animationTimingFunction: 'cubic-bezier(0.5, 0, 0.701732, 0.495819)',
    transform: 'translateX(0px)',
  },
  '59.15%': {
    animationTimingFunction: 'cubic-bezier(0.302435, 0.381352, 0.55, 0.956352)',
    transform: 'translateX(83.6714%)',
  },
  '100%': { transform: 'translateX(200.611%)' },
})

const primaryScale = stylex.keyframes({
  '0%': { transform: 'scaleX(0.08)' },
  '36.65%': {
    animationTimingFunction: 'cubic-bezier(0.334731, 0.12482, 0.785844, 1)',
    transform: 'scaleX(0.08)',
  },
  '69.15%': {
    animationTimingFunction: 'cubic-bezier(0.06, 0.11, 0.6, 1)',
    transform: 'scaleX(0.661479)',
  },
  '100%': { transform: 'scaleX(0.08)' },
})

const secondaryTranslate = stylex.keyframes({
  '0%': {
    animationTimingFunction: 'cubic-bezier(0.15, 0, 0.515058, 0.409685)',
    transform: 'translateX(0px)',
  },
  '25%': {
    animationTimingFunction: 'cubic-bezier(0.31033, 0.284058, 0.8, 0.733712)',
    transform: 'translateX(37.6519%)',
  },
  '48.35%': {
    animationTimingFunction: 'cubic-bezier(0.4, 0.627035, 0.6, 0.902026)',
    transform: 'translateX(84.3862%)',
  },
  '100%': { transform: 'translateX(160.278%)' },
})

const secondaryScale = stylex.keyframes({
  '0%': {
    animationTimingFunction:
      'cubic-bezier(0.205028, 0.057051, 0.57661, 0.453971)',
    transform: 'scaleX(0.08)',
  },
  '19.15%': {
    animationTimingFunction:
      'cubic-bezier(0.152313, 0.196432, 0.648374, 1.00432)',
    transform: 'scaleX(0.457104)',
  },
  '44.15%': {
    animationTimingFunction:
      'cubic-bezier(0.257759, -0.003163, 0.211762, 1.38179)',
    transform: 'scaleX(0.72796)',
  },
  '100%': { transform: 'scaleX(0.08)' },
})

// The indeterminate track's pieces, which follow the bars rather than being
// drawn by them. Each bar is two moves at once — its translation, and its
// scale about its own middle — and a piece takes the two as two moves of its
// own: the translation as `translate`, and the end of the scaled bar it sits
// beside as a `transform`, half the scale's share of the row either side of
// the middle. The two properties compose by adding, and each runs on its
// bar's own keyframes, at the same times and on the same curves, so a piece
// is exactly where its bar's end is at every moment. They are written in
// `cqi`, shares of the row, since a piece is wider than the row and a
// percentage would be a share of the piece.
//
// `Return` and the shift the other way are what a clip uses to hand its
// contents back to the row's own frame — see `trackBeforeSecondary`.
const primaryTravel = stylex.keyframes({
  '0%': { translate: '0cqi' },
  '20%': {
    animationTimingFunction: 'cubic-bezier(0.5, 0, 0.701732, 0.495819)',
    translate: '0cqi',
  },
  '59.15%': {
    animationTimingFunction: 'cubic-bezier(0.302435, 0.381352, 0.55, 0.956352)',
    translate: '83.6714cqi',
  },
  '100%': { translate: '200.611cqi' },
})

const primaryReturn = stylex.keyframes({
  '0%': { translate: '0cqi' },
  '20%': {
    animationTimingFunction: 'cubic-bezier(0.5, 0, 0.701732, 0.495819)',
    translate: '0cqi',
  },
  '59.15%': {
    animationTimingFunction: 'cubic-bezier(0.302435, 0.381352, 0.55, 0.956352)',
    translate: '-83.6714cqi',
  },
  '100%': { translate: '-200.611cqi' },
})

// Where the primary bar starts and ends either side of its middle: half its
// scale, 0.08, 0.661479 and back, as a share of the row.
const primaryStartShift = stylex.keyframes({
  '0%': { transform: 'translateX(-4cqi)' },
  '36.65%': {
    animationTimingFunction: 'cubic-bezier(0.334731, 0.12482, 0.785844, 1)',
    transform: 'translateX(-4cqi)',
  },
  '69.15%': {
    animationTimingFunction: 'cubic-bezier(0.06, 0.11, 0.6, 1)',
    transform: 'translateX(-33.07395cqi)',
  },
  '100%': { transform: 'translateX(-4cqi)' },
})

const primaryEndShift = stylex.keyframes({
  '0%': { transform: 'translateX(4cqi)' },
  '36.65%': {
    animationTimingFunction: 'cubic-bezier(0.334731, 0.12482, 0.785844, 1)',
    transform: 'translateX(4cqi)',
  },
  '69.15%': {
    animationTimingFunction: 'cubic-bezier(0.06, 0.11, 0.6, 1)',
    transform: 'translateX(33.07395cqi)',
  },
  '100%': { transform: 'translateX(4cqi)' },
})

const secondaryTravel = stylex.keyframes({
  '0%': {
    animationTimingFunction: 'cubic-bezier(0.15, 0, 0.515058, 0.409685)',
    translate: '0cqi',
  },
  '25%': {
    animationTimingFunction: 'cubic-bezier(0.31033, 0.284058, 0.8, 0.733712)',
    translate: '37.6519cqi',
  },
  '48.35%': {
    animationTimingFunction: 'cubic-bezier(0.4, 0.627035, 0.6, 0.902026)',
    translate: '84.3862cqi',
  },
  '100%': { translate: '160.278cqi' },
})

const secondaryReturn = stylex.keyframes({
  '0%': {
    animationTimingFunction: 'cubic-bezier(0.15, 0, 0.515058, 0.409685)',
    translate: '0cqi',
  },
  '25%': {
    animationTimingFunction: 'cubic-bezier(0.31033, 0.284058, 0.8, 0.733712)',
    translate: '-37.6519cqi',
  },
  '48.35%': {
    animationTimingFunction: 'cubic-bezier(0.4, 0.627035, 0.6, 0.902026)',
    translate: '-84.3862cqi',
  },
  '100%': { translate: '-160.278cqi' },
})

// Half the secondary bar's scale: 0.08, 0.457104, 0.72796 and back.
const secondaryStartShift = stylex.keyframes({
  '0%': {
    animationTimingFunction:
      'cubic-bezier(0.205028, 0.057051, 0.57661, 0.453971)',
    transform: 'translateX(-4cqi)',
  },
  '19.15%': {
    animationTimingFunction:
      'cubic-bezier(0.152313, 0.196432, 0.648374, 1.00432)',
    transform: 'translateX(-22.8552cqi)',
  },
  '44.15%': {
    animationTimingFunction:
      'cubic-bezier(0.257759, -0.003163, 0.211762, 1.38179)',
    transform: 'translateX(-36.398cqi)',
  },
  '100%': { transform: 'translateX(-4cqi)' },
})

const secondaryEndShift = stylex.keyframes({
  '0%': {
    animationTimingFunction:
      'cubic-bezier(0.205028, 0.057051, 0.57661, 0.453971)',
    transform: 'translateX(4cqi)',
  },
  '19.15%': {
    animationTimingFunction:
      'cubic-bezier(0.152313, 0.196432, 0.648374, 1.00432)',
    transform: 'translateX(22.8552cqi)',
  },
  '44.15%': {
    animationTimingFunction:
      'cubic-bezier(0.257759, -0.003163, 0.211762, 1.38179)',
    transform: 'translateX(36.398cqi)',
  },
  '100%': { transform: 'translateX(4cqi)' },
})

// The buffer's dots scroll by one pitch of the pattern and start again.
const buffering = stylex.keyframes({
  from: { backgroundPositionX: `${THICKNESS * 2.5}px` },
  to: { backgroundPositionX: '0px' },
})

// The arc's own length, written against a path the circle normalises to 100
// with `pathLength`, so these are percentages of the circumference rather
// than lengths StyleX would have to work out.
//
// Material contracts to 10 degrees of turn and grows to 270. The 270 is 75
// of the circumference and is written as it is; the 10 is not, because the
// page's rounded ends change what a short dash draws. A round cap adds half
// the stroke at each end, so a 10-degree dash on the 40dp ring is 3px of
// path inside a 7px capsule of 4px stroke — a dot rather than the sliver
// Material's square-cut ends give at the same angle. 8 is the shortest the
// cap still draws as an arc, and it is the floor for that reason rather
// than because the page names it.
//
// Each pattern's dash and gap sum to the circle's 100, at every step of the
// interpolation between them, so the pattern repeats exactly once round
// the ring. A dash does not wrap past the start of a closed path, so with a
// longer period — the dash and a gap of 100 — an arc that had travelled late
// round the ring was cut off at the path's end, down to a dot, and grew back
// from somewhere else. And the 100 is what makes `travelArc`'s last offset,
// -300, the same position as its first, so the loop has no seam.
const expandArc = stylex.keyframes({
  '0%': { strokeDasharray: '8 92' },
  '50%': { strokeDasharray: '75 25' },
  '100%': { strokeDasharray: '8 92' },
})

// Where the arc starts. Material turns it in eight increments of 135 degrees
// rather than at a constant rate, each eased with the same curve the arc's
// growth uses, so it settles at each position and springs to the next; three
// full turns over the cycle, under the rotation's own single turn. The
// numbers here are those angles along a path of 100: 135 degrees is 37.5 of
// it, and 1080 degrees is 300.
const travelArc = stylex.keyframes({
  '12.5%': { strokeDashoffset: '-37.5' },
  '25%': { strokeDashoffset: '-75' },
  '37.5%': { strokeDashoffset: '-112.5' },
  '50%': { strokeDashoffset: '-150' },
  '62.5%': { strokeDashoffset: '-187.5' },
  '75%': { strokeDashoffset: '-225' },
  '87.5%': { strokeDashoffset: '-262.5' },
  '100%': { strokeDashoffset: '-300' },
})

const spin = stylex.keyframes({
  to: { transform: 'rotate(360deg)' },
})

// The indeterminate line's two bars, as dashes along the wave, drawn where
// the flat bars are. A flat bar is its translation and its scale about its
// own middle, so it starts half its scale's share of the row before that
// middle; its dash starts there too, which takes the dash's offset from both
// moves at once. The offset is the two added together — the middle on the
// translation's keyframes, and the half scale before it on the scale's,
// composed onto it with `add` — and the length is the scale, on its
// keyframes too; every one at the bar keyframes' times and on their curves,
// turned from shares of the row into lengths of it. The middles start where
// `PRIMARY_MIDDLE` and `SECONDARY_MIDDLE` put them, and travel the 200.611%
// and 160.278% of the row the bars do.
//
// The path starts the half stroke a round cap reaches into the row, so a
// dash's cap begins where its bar does, and the length is the bar's less
// that cap at each end, which ends the second cap where the bar ends. The
// gap after the dash is four rows long, so the dash after it never reaches
// the row.
const primaryWaveOffset = stylex.keyframes({
  '0%': { strokeDashoffset: '95.167cqi' },
  '20%': {
    animationTimingFunction: 'cubic-bezier(0.5, 0, 0.701732, 0.495819)',
    strokeDashoffset: '95.167cqi',
  },
  '59.15%': {
    animationTimingFunction: 'cubic-bezier(0.302435, 0.381352, 0.55, 0.956352)',
    strokeDashoffset: '11.4956cqi',
  },
  '100%': { strokeDashoffset: '-105.444cqi' },
})

// Half the primary bar's scale, which is how far before its middle the bar
// starts — the same numbers as `primaryEndShift`.
const primaryWaveStart = stylex.keyframes({
  '0%': { strokeDashoffset: '4cqi' },
  '36.65%': {
    animationTimingFunction: 'cubic-bezier(0.334731, 0.12482, 0.785844, 1)',
    strokeDashoffset: '4cqi',
  },
  '69.15%': {
    animationTimingFunction: 'cubic-bezier(0.06, 0.11, 0.6, 1)',
    strokeDashoffset: '33.07395cqi',
  },
  '100%': { strokeDashoffset: '4cqi' },
})

const primaryWaveLength = stylex.keyframes({
  '0%': { strokeDasharray: `calc(8cqi - ${THICKNESS}px) 400cqi` },
  '36.65%': {
    animationTimingFunction: 'cubic-bezier(0.334731, 0.12482, 0.785844, 1)',
    strokeDasharray: `calc(8cqi - ${THICKNESS}px) 400cqi`,
  },
  '69.15%': {
    animationTimingFunction: 'cubic-bezier(0.06, 0.11, 0.6, 1)',
    strokeDasharray: `calc(66.1479cqi - ${THICKNESS}px) 400cqi`,
  },
  '100%': { strokeDasharray: `calc(8cqi - ${THICKNESS}px) 400cqi` },
})

const secondaryWaveOffset = stylex.keyframes({
  '0%': {
    animationTimingFunction: 'cubic-bezier(0.15, 0, 0.515058, 0.409685)',
    strokeDashoffset: '4.8889cqi',
  },
  '25%': {
    animationTimingFunction: 'cubic-bezier(0.31033, 0.284058, 0.8, 0.733712)',
    strokeDashoffset: '-32.763cqi',
  },
  '48.35%': {
    animationTimingFunction: 'cubic-bezier(0.4, 0.627035, 0.6, 0.902026)',
    strokeDashoffset: '-79.4973cqi',
  },
  '100%': { strokeDashoffset: '-155.3891cqi' },
})

// Half the secondary bar's scale — the same numbers as `secondaryEndShift`.
const secondaryWaveStart = stylex.keyframes({
  '0%': {
    animationTimingFunction:
      'cubic-bezier(0.205028, 0.057051, 0.57661, 0.453971)',
    strokeDashoffset: '4cqi',
  },
  '19.15%': {
    animationTimingFunction:
      'cubic-bezier(0.152313, 0.196432, 0.648374, 1.00432)',
    strokeDashoffset: '22.8552cqi',
  },
  '44.15%': {
    animationTimingFunction:
      'cubic-bezier(0.257759, -0.003163, 0.211762, 1.38179)',
    strokeDashoffset: '36.398cqi',
  },
  '100%': { strokeDashoffset: '4cqi' },
})

const secondaryWaveLength = stylex.keyframes({
  '0%': {
    animationTimingFunction:
      'cubic-bezier(0.205028, 0.057051, 0.57661, 0.453971)',
    strokeDasharray: `calc(8cqi - ${THICKNESS}px) 400cqi`,
  },
  '19.15%': {
    animationTimingFunction:
      'cubic-bezier(0.152313, 0.196432, 0.648374, 1.00432)',
    strokeDasharray: `calc(45.7104cqi - ${THICKNESS}px) 400cqi`,
  },
  '44.15%': {
    animationTimingFunction:
      'cubic-bezier(0.257759, -0.003163, 0.211762, 1.38179)',
    strokeDasharray: `calc(72.796cqi - ${THICKNESS}px) 400cqi`,
  },
  '100%': { strokeDasharray: `calc(8cqi - ${THICKNESS}px) 400cqi` },
})

// Kanso's `k-slide`: the bar from a whole width before the track's start to
// two and a half widths after it.
const slide = stylex.keyframes({
  from: { transform: 'translateX(-100%)' },
  to: { transform: 'translateX(250%)' },
})

const styles = stylex.create({
  // The flat line's active indicator, likewise, and the same out of sight
  // under a standing wave as `flatUnderLineWave` is.
  activeFade: {
    transitionProperty: 'inline-size, opacity',
  },
  activeUnderWave: {
    opacity: { default: 0, [REDUCED_MOTION]: 1, [TOO_WIDE]: 1 },
    transitionProperty: 'inline-size, opacity',
  },
  arcActive: {
    stroke: { default: colors.accent, [FORCED_COLORS]: 'Highlight' },
  },
  // The flat ring's active arc moves its opacity as well as its dashes when
  // a wave is drawn over it, so the two crossfade in step.
  arcFade: {
    transitionProperty: 'stroke-dasharray, stroke-dashoffset, opacity',
  },
  // Two of the ring's three animations: the arc's length, and its start
  // travelling the circle.
  //
  // Under reduced motion both stop and the arc holds a quarter of the
  // circle, which the rotation alone turns — see `REDUCED_TURN_MS`.
  arcIndeterminate: {
    animationDuration: `${ARC_MS}ms, ${CYCLE_MS}ms`,
    animationIterationCount: 'infinite, infinite',
    animationName: {
      default: `${expandArc}, ${travelArc}`,
      [REDUCED_MOTION]: 'none',
    },
    animationTimingFunction: `${RING_EASING}, ${RING_EASING}`,
    stroke: { default: colors.accent, [FORCED_COLORS]: 'Highlight' },
    strokeDasharray: { default: null, [REDUCED_MOTION]: REDUCED_ARC },
    transitionProperty: 'none',
  },
  // Material's own transition for a determinate ring, on both arcs rather
  // than on the active one alone. `arcsFor` moves the track's dash pattern
  // and its offset with the value just as much as the active arc's, so
  // easing one and not the other snapped the 4dp gap between them shut and
  // open again while the active arc grew smoothly.
  arcMotion: {
    '@media (prefers-reduced-motion: reduce)': { transitionDuration: '0s' },
    transitionDuration: motion.durationLong2,
    transitionProperty: 'stroke-dasharray, stroke-dashoffset',
    transitionTimingFunction: 'cubic-bezier(0, 0, 0.2, 1)',
  },
  arcTrack: {
    // An author's stroke is kept as written under forced colours, so the
    // track was its pale container on the mode's `Canvas`, and the ring had
    // no extent: the track takes `CanvasText`, as the line's track keeps an
    // edge, and the active part takes `Highlight` over it.
    stroke: {
      default: colors.container,
      [FORCED_COLORS]: 'CanvasText',
    },
  },
  circular: {
    boxSizing: 'border-box',
    display: 'block',
    // The dash pattern starts at three o'clock; the page's indicator starts
    // at the top.
    transform: 'rotate(-90deg)',
  },
  // The third of the ring's animations: the whole thing turning, under the
  // arc's own growth and travel.
  circularIndeterminate: {
    animationDuration: {
      default: `${ROTATE_MS}ms`,
      [REDUCED_MOTION]: `${REDUCED_TURN_MS}ms`,
    },
    animationIterationCount: 'infinite',
    animationName: spin,
    animationTimingFunction: 'linear',
    transform: 'none',
  },
  // How wide the ring is drawn. The circle inside keeps its 40 user units,
  // so the stroke and the gap scale with it rather than needing numbers of
  // their own — a ring in a button is the button's own type size.
  circularSize: (size: string) => ({
    blockSize: size,
    inlineSize: size,
  }),
  // The scrolling dots beyond the buffer: the track's colour, at half the
  // thickness, one pitch of five apart. Under reduced motion they hold
  // still as a pattern, which says "not loaded yet" just as well.
  //
  // Under forced colours the buffer draws nothing, the dots and the solid
  // part before them alike, since both are the track's own colour and the
  // mode draws the track as its edge alone. What the line keeps there is the
  // value, in `Highlight`, which is the one thing a reader has to have.
  dots: {
    animationDuration: `${BUFFER_MS}ms`,
    animationIterationCount: 'infinite',
    animationName: { default: buffering, [REDUCED_MOTION]: 'none' },
    animationTimingFunction: 'linear',
    backgroundImage: `radial-gradient(circle at ${THICKNESS / 2}px 50%, ${colors.container} ${THICKNESS / 2}px, transparent ${THICKNESS / 2}px)`,
    backgroundRepeat: 'repeat-x',
    backgroundSize: `${THICKNESS * 2.5}px ${THICKNESS}px`,
    blockSize: '100%',
    boxSizing: 'border-box',
    flexGrow: 1,
    minInlineSize: 0,
  },
  // The dots under `inherit`, in the quarter of the surrounding colour that
  // `indicatorStyles.inheritTrack` gives the rest of the track. Written out
  // rather than drawn from that style, since the colour here sits inside a
  // gradient; the buffer's test holds the two to the same colour.
  dotsInherit: {
    backgroundImage: `radial-gradient(circle at ${THICKNESS / 2}px 50%, color-mix(in srgb, currentColor 25%, transparent) ${THICKNESS / 2}px, transparent ${THICKNESS / 2}px)`,
  },
  // The wavy indeterminate line, which reduced motion swaps for Kanso's
  // still bar: a wave is motion even standing still, and so are bars that
  // keep sweeping, however slowly.
  expressiveMotion: {
    display: { default: null, [REDUCED_MOTION]: 'none' },
  },
  // The same on the line, which draws flat once it is wider than the wave
  // reaches. The indeterminate line's track is drawn either way, so only its
  // bars take this.
  flatUnderLineWave: {
    opacity: { default: 0, [TOO_WIDE]: 1 },
  },
  // The flat drawing a wave is drawn over: out of sight while the wave
  // stands, and the drawing itself under reduced motion.
  flatUnderWave: {
    opacity: { default: 0, [REDUCED_MOTION]: 1 },
  },
  // The bars of the indeterminate line: full width, scaled and translated
  // from the left edge, and started off it.
  //
  // Physical rather than logical, deliberately. The keyframes are Material's
  // own percentages and they translate one way only, so a logical inset
  // would start the bar at the right edge under a right-to-left writing
  // mode while the sweep kept pushing it further right — off the row it is
  // meant to cross. The direction is handled once, by mirroring the row; see
  // `indeterminateRow`.
  indeterminateBar: {
    blockSize: `${THICKNESS}px`,
    boxSizing: 'border-box',
    inlineSize: '100%',
    insetBlockStart: 0,
    position: 'absolute',
    transformOrigin: 'left center',
  },
  // The bars of the indeterminate line carry the same pill every other part
  // of the component draws, which is what Material gives its own inner bar.
  // The radius is drawn under the bar's own scale, so it flattens as the bar
  // narrows — that is inherent to scaling the bar rather than sizing it, and
  // Material's does the same.
  //
  // Under forced colours the bars are `Highlight` and the track keeps an
  // edge, as the determinate line's parts do — see src/indicator/styles.ts.
  indeterminateBarInner: {
    backgroundColor: { default: colors.accent, [FORCED_COLORS]: 'Highlight' },
    borderRadius: radii.pill,
    boxSizing: 'border-box',
    inset: 0,
    position: 'absolute',
  },
  // The row the bars run inside, which clips them at both ends, and the
  // container the track's pieces are measured against.
  //
  // The whole row is mirrored under a right-to-left writing mode, which is
  // what makes the sweep travel in the reading direction. The bars inside it
  // are positioned and translated in physical terms on purpose — see
  // `indeterminateBar` — so mirroring them one by one would mean mirroring
  // Material's tuned keyframes too. Flipping the row instead turns the whole
  // coordinate system over at once, and everything drawn in it is
  // symmetric: the track, and two bars whose corners are the same pill at
  // both ends.
  indeterminateRow: {
    blockSize: `${THICKNESS}px`,
    borderRadius: radii.pill,
    boxSizing: 'border-box',
    containerType: 'inline-size',
    inlineSize: '100%',
    overflow: 'hidden',
    position: 'relative',
    transform: { ':dir(rtl)': 'scaleX(-1)', default: 'none' },
  },
  // Kanso's bar (`k-progress__bar`), from the track's start, in `accent`.
  // Its width moves when the value changes, as the expressive line's does,
  // and at once under reduced motion.
  kansoBar: {
    backgroundColor: { default: colors.accent, [FORCED_COLORS]: 'Highlight' },
    borderRadius: '2px',
    boxSizing: 'border-box',
    insetBlock: 0,
    insetInlineStart: 0,
    position: 'absolute',
    transitionDuration: {
      default: motion.durationMedium1,
      [REDUCED_MOTION]: '0s',
    },
    transitionProperty: 'inline-size',
    transitionTimingFunction: DETERMINATE_EASING,
  },
  kansoBarAt: (percentage: number) => ({
    inlineSize: `${percentage}%`,
  }),
  // Kanso's indeterminate bar, sliding across. Physical for the reason
  // `kansoTrackSliding` gives. Under reduced motion it stands still as the
  // whole track at 40%, which Kanso's page draws, so a reader who has asked
  // for less motion still sees that something is going on.
  kansoBarSliding: {
    animationDuration: `${SLIDE_MS}ms`,
    animationIterationCount: 'infinite',
    animationName: { default: slide, [REDUCED_MOTION]: 'none' },
    animationTimingFunction: motion.easingStandard,
    inlineSize: { default: `${SLIDE_SHARE}%`, [REDUCED_MOTION]: '100%' },
    left: 0,
    opacity: { default: null, [REDUCED_MOTION]: STILL_OPACITY },
    transitionProperty: 'none',
  },
  // Kanso's line (`k-progress`): a 4px track in `container` with 2px
  // corners, clipping the bar inside it. Its edge under forced colours is an
  // outline inside it, as the expressive line's track keeps.
  kansoTrack: {
    backgroundColor: colors.container,
    blockSize: `${THICKNESS}px`,
    borderRadius: '2px',
    boxSizing: 'border-box',
    inlineSize: '100%',
    outlineColor: { default: null, [FORCED_COLORS]: 'CanvasText' },
    outlineOffset: { default: null, [FORCED_COLORS]: '-1px' },
    outlineStyle: { default: null, [FORCED_COLORS]: 'solid' },
    outlineWidth: { default: null, [FORCED_COLORS]: '1px' },
    overflow: 'hidden',
    position: 'relative',
  },
  // The indeterminate track is mirrored under a right-to-left writing mode,
  // so the bar slides in the reading direction while its keyframes stay
  // physical.
  kansoTrackSliding: {
    transform: { ':dir(rtl)': 'scaleX(-1)', default: 'none' },
  },
  primaryBar: {
    animationDuration: `${INDETERMINATE_MS}ms`,
    animationIterationCount: 'infinite',
    animationName: primaryTranslate,
    animationTimingFunction: 'linear',
    left: '-145.167%',
  },
  primaryBarInner: {
    animationDuration: `${INDETERMINATE_MS}ms`,
    animationIterationCount: 'infinite',
    animationName: primaryScale,
    animationTimingFunction: 'linear',
  },
  // The indeterminate line's waves, one per bar, each placed by its middle
  // and the half scale before it added together — see `primaryWaveOffset`.
  // Under reduced motion the whole wavy row gives way to Kanso's still bar —
  // see `expressiveMotion`.
  primaryWave: {
    animationComposition: 'replace, add, replace',
    animationDuration: `${INDETERMINATE_MS}ms, ${INDETERMINATE_MS}ms, ${INDETERMINATE_MS}ms`,
    animationIterationCount: 'infinite, infinite, infinite',
    animationName: `${primaryWaveOffset}, ${primaryWaveStart}, ${primaryWaveLength}`,
    animationTimingFunction: 'linear, linear, linear',
    stroke: { default: colors.accent, [FORCED_COLORS]: 'Highlight' },
  },
  // The full ring of track an indeterminate ring turns over, as Kanso's
  // spinner draws its arc on a `container` ring.
  ringTrack: {
    stroke: { default: colors.container, [FORCED_COLORS]: 'CanvasText' },
  },
  // The ring's wave, hidden under reduced motion, where the flat arc
  // beneath it is drawn instead.
  ringWave: {
    display: { default: null, [REDUCED_MOTION]: 'none' },
  },
  // A circular indicator is its own size rather than the room it is given:
  // as wide as the wider of its ring and its label row, and set in a line
  // like a word, so two rings in a block sit side by side and a ring sized
  // in `em` sits in the text it is sized to, its middle on the text's as an
  // inline icon's is. The label row spans that width, so a value ends it as
  // it ends a line's; the ring has a size of its own and stays at the start.
  // In a flex or grid parent, where every ring here is drawn, it is laid out
  // as an item and the inline half changes nothing.
  rootCircular: {
    display: 'inline-flex',
    inlineSize: 'auto',
    verticalAlign: 'middle',
  },
  secondaryBar: {
    animationDuration: `${INDETERMINATE_MS}ms`,
    animationIterationCount: 'infinite',
    animationName: secondaryTranslate,
    animationTimingFunction: 'linear',
    left: '-54.8889%',
  },
  secondaryBarInner: {
    animationDuration: `${INDETERMINATE_MS}ms`,
    animationIterationCount: 'infinite',
    animationName: secondaryScale,
    animationTimingFunction: 'linear',
  },
  secondaryWave: {
    animationComposition: 'replace, add, replace',
    animationDuration: `${INDETERMINATE_MS}ms, ${INDETERMINATE_MS}ms, ${INDETERMINATE_MS}ms`,
    animationIterationCount: 'infinite, infinite, infinite',
    animationName: `${secondaryWaveOffset}, ${secondaryWaveStart}, ${secondaryWaveLength}`,
    animationTimingFunction: 'linear, linear, linear',
    stroke: { default: colors.accent, [FORCED_COLORS]: 'Highlight' },
  },
  stillOnly: {
    display: { default: 'none', [REDUCED_MOTION]: 'block' },
    inlineSize: '100%',
  },
  // The indeterminate track's pieces, each placed by the bar end it follows:
  // its static place is that end before the bar moves, the gap beyond it,
  // and the two keyframes on it move it as the end moves — see
  // `primaryTravel`.
  //
  // The piece after the primary bar is the one between the bars, and it ends
  // at the secondary bar's start, which moves on keyframes of its own. It is
  // drawn inside a clip that follows the secondary bar's start, then, and
  // the clip hands its contents back to the row's frame by undoing its own
  // two moves, so the piece inside follows the primary bar as the others do.
  // The piece before the primary bar shares that clip, which never cuts it:
  // the primary bar trails the secondary across the whole cycle. The clip is
  // a pill, which rounds the end it cuts as the page rounds every end.
  trackAfterPrimary: {
    animationName: `${primaryTravel}, ${primaryEndShift}`,
    left: `calc(${PRIMARY_MIDDLE}cqi + ${GAP}px)`,
  },
  // Under forced colours a piece is its edge alone, and a clip cuts the
  // edge it rounds: the piece between the bars lost its last end. The same
  // stretch is drawn again the other way round for that mode — the piece
  // that ends at the secondary bar, inside a clip that follows the primary —
  // and the two edges together close it at both ends.
  trackAfterPrimaryEdge: {
    display: { default: 'none', [FORCED_COLORS]: 'block' },
  },
  trackAfterPrimaryEdgeFrame: {
    animationName: `${primaryReturn}, ${primaryStartShift}`,
    left: `calc(${-PRIMARY_MIDDLE}cqi - ${GAP}px)`,
  },
  trackAfterSecondary: {
    animationName: `${secondaryTravel}, ${secondaryEndShift}`,
    left: `calc(${SECONDARY_MIDDLE}cqi + ${GAP}px)`,
  },
  trackBeforePrimary: {
    animationName: `${primaryTravel}, ${primaryStartShift}`,
    left: `calc(${PRIMARY_MIDDLE}cqi - ${TRACK_REACH}cqi - ${GAP}px)`,
  },
  trackBeforeSecondary: {
    animationName: `${secondaryTravel}, ${secondaryStartShift}`,
    left: `calc(${SECONDARY_MIDDLE}cqi - ${TRACK_REACH}cqi - ${GAP}px)`,
  },
  trackBeforeSecondaryFrame: {
    animationName: `${secondaryReturn}, ${secondaryEndShift}`,
    left: `calc(${TRACK_REACH}cqi - ${SECONDARY_MIDDLE}cqi + ${GAP}px)`,
  },
  trackBuffered: {
    backgroundColor: colors.container,
    blockSize: '100%',
    boxSizing: 'border-box',
    flexShrink: 0,
  },
  // How far the buffer reaches into the track.
  trackBufferedAt: (share: number) => ({
    inlineSize: `${share}%`,
  }),
  trackClip: {
    borderRadius: radii.pill,
    inlineSize: `${TRACK_REACH}cqi`,
    overflow: 'hidden',
  },
  trackFill: {
    backgroundColor: colors.container,
  },
  // A clip's contents, a row wide and back where the row is.
  trackFrame: {
    inlineSize: '100cqi',
  },
  // What every element of the indeterminate track shares: placed in the
  // row's height, and moved over the bars' 2s.
  trackMotion: {
    animationDuration: `${INDETERMINATE_MS}ms, ${INDETERMINATE_MS}ms`,
    animationIterationCount: 'infinite, infinite',
    animationTimingFunction: 'linear, linear',
    blockSize: '100%',
    boxSizing: 'border-box',
    insetBlockStart: 0,
    position: 'absolute',
  },
  // A piece of the track, with the forced-colours edge the determinate
  // line's track keeps — see src/indicator/styles.ts.
  trackPiece: {
    borderRadius: radii.pill,
    inlineSize: `${TRACK_REACH}cqi`,
    outlineColor: { default: null, [FORCED_COLORS]: 'CanvasText' },
    outlineOffset: { default: null, [FORCED_COLORS]: '-1px' },
    outlineStyle: { default: null, [FORCED_COLORS]: 'solid' },
    outlineWidth: { default: null, [FORCED_COLORS]: '1px' },
  },
  // The pieces together, over the row.
  trackPieces: {
    boxSizing: 'border-box',
    inset: 0,
    position: 'absolute',
  },
  // The determinate line's wave, cut to the active indicator's length by its
  // dash: the value's share of the row less the stop and the gap before it,
  // as `activeAt` gives the flat one, less the half stroke each round cap
  // adds at either end. The path is measured in its own horizontal extent,
  // so a length along it is a width across the row.
  waveAt: (percentage: number) => ({
    strokeDasharray: `max(0px, (100cqi - ${GAP + THICKNESS}px) * ${percentage / 100} - ${THICKNESS}px) ${WAVE_REACH * 2}px`,
  }),
  // A wave lying down, at either end of a determinate value.
  waveFlat: {
    opacity: 0,
  },
  // The wave over the line: the row's whole box, mirrored under a
  // right-to-left writing mode so it starts at the inline start, and gone
  // under reduced motion or once the row is wider than the wave reaches.
  waveLine: {
    blockSize: '100%',
    boxSizing: 'border-box',
    display: { default: 'block', [REDUCED_MOTION]: 'none', [TOO_WIDE]: 'none' },
    inlineSize: '100%',
    insetBlockStart: 0,
    left: 0,
    overflow: 'hidden',
    pointerEvents: 'none',
    position: 'absolute',
    transform: { ':dir(rtl)': 'scaleX(-1)', default: 'none' },
  },
  // The determinate wave's motion: its length in step with the flat active
  // indicator's width, and its opacity in step with the flat one's.
  waveMotion: {
    [REDUCED_MOTION]: { transitionDuration: '0s' },
    stroke: { default: colors.accent, [FORCED_COLORS]: 'Highlight' },
    transitionDuration: motion.durationMedium1,
    transitionProperty: 'stroke-dasharray, opacity',
    transitionTimingFunction: DETERMINATE_EASING,
  },
  // The wavy line's row: the wave's 10dp, with the flat line through its
  // middle, and the container the wave's dash is measured against.
  wavyRow: {
    alignItems: 'center',
    blockSize: `${WAVE_HEIGHT}px`,
    boxSizing: 'border-box',
    containerType: 'inline-size',
    display: 'flex',
    inlineSize: '100%',
    position: 'relative',
  },
})

type ProgressIndicatorProps = {
  /**
   * How far the work is loaded ahead of the value — a video's buffered
   * seconds, a queue's fetched pages. Read on the same scale as `value`: the
   * track is solid up to it and dotted beyond. One of Material Design's
   * expressive forms, so a line given a buffer is drawn as Material Design
   * draws it, with a 4px gap after the bar and a stop at the end. Ignored
   * while the indicator is indeterminate, and by the ring, which draws no
   * buffer; left out for work with nothing to buffer.
   */
  buffer?: number
  /** A function may compute the class from the indicator's render state. */
  className?: RACProgressBarProps['className']
  /**
   * How wide the ring is drawn, as a CSS length: 40px unless given, for the
   * flat ring and the wavy one alike. Everything inside scales with it, so
   * `1em` gives a ring the size of the type around it. Kanso's range is 24px
   * to 40px — its spinner in a row or a button, and the one for a region —
   * so stay inside it. Ignored by the line, which fills the width it is
   * given.
   *
   * A length rather than a step of the size scale: a ring sized to the type
   * around it is what the prop is for, and no fixed scale gives that.
   * @default '40px'
   */
  diameter?: string
  /**
   * What the work is, shown above the indicator. A screen reader reads it as
   * the indicator's name; an indicator whose surroundings name it takes
   * `aria-label` instead and leaves this out.
   */
  label?: ReactNode
  /**
   * `flat` is Kanso's plain bar and ring. `wavy` is Material Design's
   * expressive form: the active indicator drawn as a wave, which lies flat
   * near either end of a determinate value, beside a flat track with
   * Material Design's 4px gap and its stop at the end. Under
   * `prefers-reduced-motion` a wavy indicator is drawn flat, and a wavy line
   * whose length is unknown stands still as Kanso's does.
   * @default 'flat'
   */
  shape?: ProgressIndicatorShape
  /**
   * Whether the value is shown at the end of the label's row. Ignored while
   * the indicator is indeterminate, which has no value to show. On a ring
   * the row sits above it, and the indicator is as wide as the wider of the
   * two.
   * @default false
   */
  showValue?: boolean
  /** A function may compute the style from the indicator's render state. */
  style?: RACProgressBarProps['style']
  /**
   * Which colours it is drawn in. `accent` is Kanso's — the bar in `accent`
   * over a `container` track — and `inherit` takes the colour around it, for
   * an indicator inside something that already has one, such as a button,
   * where the accent would be the fill.
   *
   * `primary` is deprecated: it is Material Design's name for what is now
   * `accent`, and draws the accent.
   * @default 'accent'
   */
  tone?: ProgressIndicatorTone
  /**
   * The bar or the ring: `linear` fills the width it is given, `circular`
   * is 40px across unless `diameter` says otherwise.
   * @default 'linear'
   */
  variant?: ProgressIndicatorVariant
} & Omit<RACProgressBarProps, 'children' | 'className' | 'style'>

type ProgressIndicatorShape = 'flat' | 'wavy'

// The shared line's two tones, and Material Design's name for the first,
// kept working and deprecated.
type ProgressIndicatorTone = 'accent' | 'inherit' | 'primary'

type ProgressIndicatorVariant = 'circular' | 'linear'

// The dashes that cut the two arcs out of one circle. The active arc runs
// from the top for its share of the circumference; the track picks up after
// it and stops before it comes back round.
//
// Every arc ends in a round cap, which reaches half the stroke past the end
// of its dash, so two dashes 4dp apart touch. The room between them is the
// page's gap and a cap either side of it, which is how the gap is measured:
// between what is drawn, as the line's is between its parts. Compose's ring
// adds the stroke to its gap for a round cap in the same way.
//
// That room is never longer than the active arc, Compose's rule too, so an
// empty ring is the whole track rather than a track with a dot wedged
// between its ends. A dash of no length draws its caps all the same, as a
// dot, so an arc with nothing to draw takes flat caps and draws nothing.
function arcsFor(percentage: number | undefined, circumference: number) {
  const active = ((percentage ?? 0) / 100) * circumference
  const room = Math.min(active, GAP + THICKNESS)
  const track = Math.max(0, circumference - active - 2 * room)

  return {
    active: {
      strokeDasharray: `${active} ${circumference}`,
      strokeDashoffset: 0,
      strokeLinecap: capFor(active),
    },
    track: {
      strokeDasharray: `${track} ${circumference}`,
      strokeDashoffset: -(active + room),
      strokeLinecap: capFor(track),
    },
  }
}

// How much of the track the buffer covers. The buffer is read on the value's
// scale, and the track holds what the value has not taken, so the solid part
// is the buffer's share of that remainder.
function bufferShare(
  buffer: number | undefined,
  percentage: number | undefined,
  minValue: number,
  maxValue: number,
) {
  if (buffer === undefined) {
    return undefined
  }
  const value = percentage ?? 0
  const range = maxValue - minValue
  const buffered = range === 0 ? 0 : ((buffer - minValue) / range) * 100
  const remaining = 100 - value
  if (remaining <= 0) {
    return 0
  }
  return Math.min(100, Math.max(0, ((buffered - value) / remaining) * 100))
}

// An arc's caps: round, as the page draws every end, unless the arc has no
// length to draw — see `arcsFor`.
function capFor(length: number) {
  return length > 0 ? ('round' as const) : ('butt' as const)
}

function CircularTrack({
  diameter,
  isIndeterminate,
  percentage,
  shape,
  tone,
}: {
  diameter: string
  isIndeterminate: boolean
  percentage: number | undefined
  shape: ProgressIndicatorShape
  tone: IndicatorTone
}) {
  const inherit = tone === 'inherit'
  const wavy = shape === 'wavy'
  const size = wavy ? WAVY_SIZE : CIRCULAR_SIZE
  const radius = wavy ? WAVY_RADIUS : RADIUS
  const circumference = wavy ? WAVY_CIRCUMFERENCE : CIRCUMFERENCE
  const arcs = arcsFor(percentage, circumference)
  const waving = wavy && (isIndeterminate || isWaving(percentage))

  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${size} ${size}`}
      {...stylex.props(
        styles.circular,
        styles.circularSize(diameter),
        isIndeterminate && styles.circularIndeterminate,
      )}
    >
      {isIndeterminate ? (
        <circle
          cx={size / 2}
          cy={size / 2}
          fill="none"
          r={radius}
          strokeWidth={THICKNESS}
          {...stylex.props(
            styles.ringTrack,
            inherit && indicatorStyles.inheritTrack,
          )}
        />
      ) : (
        <circle
          cx={size / 2}
          cy={size / 2}
          fill="none"
          r={radius}
          strokeDasharray={arcs.track.strokeDasharray}
          strokeDashoffset={arcs.track.strokeDashoffset}
          strokeLinecap={arcs.track.strokeLinecap}
          strokeWidth={THICKNESS}
          {...stylex.props(
            styles.arcMotion,
            styles.arcTrack,
            inherit && indicatorStyles.inheritTrack,
          )}
        />
      )}
      <circle
        cx={size / 2}
        cy={size / 2}
        fill="none"
        pathLength={isIndeterminate ? 100 : undefined}
        r={radius}
        strokeDasharray={
          isIndeterminate ? undefined : arcs.active.strokeDasharray
        }
        strokeDashoffset={
          isIndeterminate ? undefined : arcs.active.strokeDashoffset
        }
        strokeLinecap={isIndeterminate ? 'round' : arcs.active.strokeLinecap}
        strokeWidth={THICKNESS}
        {...stylex.props(
          isIndeterminate ? styles.arcIndeterminate : styles.arcMotion,
          isIndeterminate ? null : styles.arcActive,
          inherit && indicatorStyles.inheritActive,
          wavy && !isIndeterminate && styles.arcFade,
          waving && styles.flatUnderWave,
        )}
      />
      {wavy ? (
        // The wave, over the flat arc and cut by the same dashes. Measured
        // as the circle it runs round, so a length along it is a share of
        // the way round.
        <path
          d={RING_WAVE}
          fill="none"
          pathLength={isIndeterminate ? 100 : circumference}
          strokeDasharray={
            isIndeterminate ? undefined : arcs.active.strokeDasharray
          }
          strokeLinecap={isIndeterminate ? 'round' : arcs.active.strokeLinecap}
          strokeWidth={THICKNESS}
          {...stylex.props(
            isIndeterminate ? styles.arcIndeterminate : styles.arcMotion,
            isIndeterminate ? null : [styles.arcActive, styles.arcFade],
            inherit && indicatorStyles.inheritActive,
            styles.ringWave,
            !waving && styles.waveFlat,
          )}
        />
      ) : null}
    </svg>
  )
}

// What the indicator draws, from React Aria's render state. Built by a call
// rather than written inline at the prop, which is what react-perf's
// no-new-function-as-prop is after; the React Compiler memoises the result
// on its inputs.
function indicatorContent(
  label: ReactNode,
  showValue: boolean,
  variant: ProgressIndicatorVariant,
  buffer: number | undefined,
  minValue: number,
  maxValue: number,
  diameter: string,
  shape: ProgressIndicatorShape,
  tone: IndicatorTone,
) {
  return (state: ProgressBarRenderProps) => (
    <>
      <IndicatorLabels
        label={label}
        value={
          showValue && !state.isIndeterminate ? state.valueText : undefined
        }
      />
      {variant === 'circular' ? (
        <CircularTrack
          diameter={diameter}
          isIndeterminate={state.isIndeterminate}
          percentage={state.percentage}
          shape={shape}
          tone={tone}
        />
      ) : (
        <LinearTrack
          buffer={bufferShare(buffer, state.percentage, minValue, maxValue)}
          isIndeterminate={state.isIndeterminate}
          percentage={state.percentage}
          shape={shape}
          tone={tone}
        />
      )}
    </>
  )
}

// Whether a determinate wave stands at this value — see `WAVE_FROM`.
function isWaving(percentage: number | undefined) {
  const value = percentage ?? 0
  return value > WAVE_FROM && value < WAVE_UNTIL
}

// Kanso's line: the track, and the bar at the value's share of it or
// sliding across it.
function KansoLine({
  isIndeterminate,
  percentage,
  tone,
}: {
  isIndeterminate: boolean
  percentage: number | undefined
  tone: IndicatorTone
}) {
  const inherit = tone === 'inherit'
  return (
    <div
      {...stylex.props(
        styles.kansoTrack,
        isIndeterminate && styles.kansoTrackSliding,
        inherit && indicatorStyles.inheritTrack,
      )}
    >
      <span
        {...stylex.props(
          styles.kansoBar,
          isIndeterminate
            ? styles.kansoBarSliding
            : styles.kansoBarAt(percentage ?? 0),
          inherit && indicatorStyles.inheritActive,
        )}
      />
    </div>
  )
}

function LinearTrack({
  buffer,
  isIndeterminate,
  percentage,
  shape,
  tone,
}: {
  buffer: number | undefined
  isIndeterminate: boolean
  percentage: number | undefined
  shape: ProgressIndicatorShape
  tone: IndicatorTone
}) {
  const inherit = tone === 'inherit'
  const wavy = shape === 'wavy'

  // Kanso's plain line, unless one of the expressive forms is asked for: the
  // wave, or a buffer, which is drawn only while there is a value.
  if (!wavy && (isIndeterminate || buffer === undefined)) {
    return (
      <KansoLine
        isIndeterminate={isIndeterminate}
        percentage={percentage}
        tone={tone}
      />
    )
  }

  if (isIndeterminate) {
    // Material Design's two bars, with the track's pieces kept 4dp clear of
    // them, under the wave whose dashes are drawn where those bars are.
    const fill = [styles.trackFill, inherit && indicatorStyles.inheritTrack]
    const bars = (
      <div {...stylex.props(styles.indeterminateRow, styles.expressiveMotion)}>
        <span {...stylex.props(styles.trackPieces)}>
          <span
            {...stylex.props(
              styles.trackMotion,
              styles.trackClip,
              styles.trackBeforeSecondary,
            )}
          >
            <span
              {...stylex.props(
                styles.trackMotion,
                styles.trackFrame,
                styles.trackBeforeSecondaryFrame,
              )}
            >
              <span
                {...stylex.props(
                  styles.trackMotion,
                  styles.trackPiece,
                  fill,
                  styles.trackBeforePrimary,
                )}
              />
              <span
                {...stylex.props(
                  styles.trackMotion,
                  styles.trackPiece,
                  fill,
                  styles.trackAfterPrimary,
                )}
              />
            </span>
          </span>
          <span
            {...stylex.props(
              styles.trackMotion,
              styles.trackClip,
              styles.trackAfterPrimary,
              styles.trackAfterPrimaryEdge,
            )}
          >
            <span
              {...stylex.props(
                styles.trackMotion,
                styles.trackFrame,
                styles.trackAfterPrimaryEdgeFrame,
              )}
            >
              <span
                {...stylex.props(
                  styles.trackMotion,
                  styles.trackPiece,
                  styles.trackBeforeSecondary,
                )}
              />
            </span>
          </span>
          <span
            {...stylex.props(
              styles.trackMotion,
              styles.trackPiece,
              fill,
              styles.trackAfterSecondary,
            )}
          />
        </span>
        <span
          {...stylex.props(
            styles.indeterminateBar,
            styles.primaryBar,
            wavy && styles.flatUnderLineWave,
          )}
        >
          <span
            {...stylex.props(
              styles.indeterminateBarInner,
              styles.primaryBarInner,
              inherit && indicatorStyles.inheritActive,
            )}
          />
        </span>
        <span
          {...stylex.props(
            styles.indeterminateBar,
            styles.secondaryBar,
            wavy && styles.flatUnderLineWave,
          )}
        >
          <span
            {...stylex.props(
              styles.indeterminateBarInner,
              styles.secondaryBarInner,
              inherit && indicatorStyles.inheritActive,
            )}
          />
        </span>
      </div>
    )
    return (
      <div {...stylex.props(styles.wavyRow)}>
        {bars}
        <svg aria-hidden="true" {...stylex.props(styles.waveLine)}>
          <path
            d={INDETERMINATE_WAVE.path}
            fill="none"
            pathLength={INDETERMINATE_WAVE.extent}
            strokeLinecap="round"
            strokeWidth={THICKNESS}
            {...stylex.props(
              styles.primaryWave,
              inherit && indicatorStyles.inheritActive,
            )}
          />
          <path
            d={INDETERMINATE_WAVE.path}
            fill="none"
            pathLength={INDETERMINATE_WAVE.extent}
            strokeLinecap="round"
            strokeWidth={THICKNESS}
            {...stylex.props(
              styles.secondaryWave,
              inherit && indicatorStyles.inheritActive,
            )}
          />
        </svg>
        <div {...stylex.props(styles.stillOnly)}>
          <KansoLine isIndeterminate percentage={undefined} tone={tone} />
        </div>
      </div>
    )
  }

  const waving = wavy && isWaving(percentage)
  const line = (
    <IndicatorLine
      activeStyle={
        waving ? styles.activeUnderWave : wavy ? styles.activeFade : null
      }
      percentage={percentage ?? 0}
      tone={tone}
    >
      {buffer === undefined ? undefined : (
        <>
          <span
            {...stylex.props(
              styles.trackBuffered,
              styles.trackBufferedAt(buffer),
              inherit && indicatorStyles.inheritTrack,
            )}
          />
          <span {...stylex.props(styles.dots, inherit && styles.dotsInherit)} />
        </>
      )}
    </IndicatorLine>
  )
  if (!wavy) {
    return line
  }

  return (
    <div {...stylex.props(styles.wavyRow)}>
      {line}
      <svg aria-hidden="true" {...stylex.props(styles.waveLine)}>
        <path
          d={DETERMINATE_WAVE.path}
          fill="none"
          pathLength={DETERMINATE_WAVE.extent}
          strokeLinecap="round"
          strokeWidth={THICKNESS}
          {...stylex.props(
            styles.waveMotion,
            styles.waveAt(percentage ?? 0),
            !waving && styles.waveFlat,
            inherit && indicatorStyles.inheritActive,
          )}
        />
      </svg>
    </div>
  )
}

// A wave along the line, `wavelength` apart and `WAVE_AMPLITUDE` either side
// of the middle of its row, from the half stroke a round cap needs at the
// start to past `WAVE_REACH`. Each half wave is one cubic whose control
// points sit 4/(3π) of the way in from either end at 4/3 of the amplitude,
// which crests at the amplitude and leaves the middle at a sine's own slope;
// `s` mirrors the last control point, so every half wave after the first is
// the same short command with its sign flipped. `extent` is how far it runs
// across, which the path is measured in.
function linearWave(wavelength: number) {
  const half = wavelength / 2
  const inset = round((4 / (3 * Math.PI)) * half)
  const lift = round((4 / 3) * WAVE_AMPLITUDE)
  const halves = Math.ceil(WAVE_REACH / half) + 1
  let path = `M${THICKNESS / 2} ${WAVE_HEIGHT / 2}c${inset} ${-lift} ${round(half - inset)} ${-lift} ${half} 0`
  for (let index = 1; index < halves; index++) {
    path += `s${round(half - inset)} ${index % 2 === 0 ? -lift : lift} ${half} 0`
  }
  return { extent: halves * half, path }
}

/**
 * Progress through a task, as a line or a ring. Its value is React Aria's:
 * pass `value` between `minValue` and `maxValue`, or leave `value` out and
 * set `isIndeterminate` for work whose length is not known. `formatOptions`
 * says how the value reads, in the locale the page is in, and `buffer` marks
 * how far the work is loaded ahead of it.
 *
 * ```tsx
 * <ProgressIndicator label="Label" showValue value={40} />
 * ```
 *
 * The call site's `className` and `style` land on the indicator as a whole,
 * which is the element a layout positions.
 */
function ProgressIndicator({
  buffer,
  diameter,
  label,
  maxValue = 100,
  minValue = 0,
  shape = 'flat',
  showValue = false,
  tone = 'accent',
  variant = 'linear',
  ...props
}: ProgressIndicatorProps & RefAttributes<HTMLDivElement>) {
  if (tone === 'primary') {
    warnDeprecated('ProgressIndicator', 'tone="primary"', 'Write tone="accent"')
  }
  return (
    <ProgressBar
      maxValue={maxValue}
      minValue={minValue}
      {...props}
      {...mergeStatefulStyles(
        stylex.props(
          indicatorStyles.root,
          variant === 'circular' && styles.rootCircular,
        ),
        props,
      )}
    >
      {indicatorContent(
        label,
        showValue,
        variant,
        buffer,
        minValue,
        maxValue,
        diameter ?? CIRCULAR_SIZE_PX,
        shape,
        tone === 'primary' ? 'accent' : tone,
      )}
    </ProgressBar>
  )
}

// The wavy ring's path: `RING_WAVES` crests round the circle the wave runs
// round, as 20 points to a wave, starting at three o'clock and running
// clockwise as the circle's own dashes do.
function ringWave() {
  const points = RING_WAVES * 20
  const centre = WAVY_SIZE / 2
  let path = ''
  for (let index = 0; index < points; index++) {
    const angle = (index / points) * 2 * Math.PI
    const radius = WAVY_RADIUS + RING_AMPLITUDE * Math.sin(RING_WAVES * angle)
    path += `${index === 0 ? 'M' : 'L'}${round(centre + radius * Math.cos(angle))} ${round(centre + radius * Math.sin(angle))}`
  }
  return `${path}Z`
}

// Three decimal places, which keeps the paths short without moving a point
// by anything a screen could show.
function round(value: number) {
  return Math.round(value * 1000) / 1000
}

export type {
  ProgressIndicatorProps,
  ProgressIndicatorShape,
  ProgressIndicatorTone,
  ProgressIndicatorVariant,
}

export default ProgressIndicator
