'use client'

import type { ReactNode, RefAttributes } from 'react'
import type {
  ProgressBarRenderProps,
  ProgressBarProps as RACProgressBarProps,
} from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'
import { Fragment, useLayoutEffect, useRef, useState } from 'react'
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
// pieces under its wave, which is shown through a window per bar, moved
// where the flat bars are, with a round cap riding each end of the window —
// see `waveClip` and `capTravel`.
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
// Every indeterminate form moves by transforms alone, which the compositor
// runs without the main thread, so a page busy with work of its own — the
// work the indicator is there to stand for — does not stop it. A dash
// pattern or a dash offset is redrawn on the main thread each frame, which
// is what the indeterminate ring and the wavy line used to animate, and an
// arc that froze whenever a script ran said the opposite of what it meant.
// The buffer's dots move by a transform too, rather than by their
// background's position, which is repainted each frame.
//
// The determinate ring is one dashed arc rather than two halves. Material
// Web draws its ring as a pair of bordered half-circles, Angular as a pair
// of clipped SVG circles with a patch over the seam between them, and a
// determinate arc moves only when its value does, so a dash serves it and
// shares its geometry with the track's. The indeterminate ring is built as
// theirs is, from halves that turn: a window in each half turns over a
// circle held still inside it, and the halves mirror each other about the
// top — see `LONGEST_EDGE`. The three effects it composes are theirs too:
// the arc grows and shrinks over the arc's duration, the layer holding it
// steps it round the circle over four of those, and the whole thing turns
// over the rotation's. What is Kanso's is the round end the page draws,
// which a window's straight edge cannot, so a dot rides each end — see
// `IndeterminateRing`.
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
// circle rather than growing, shrinking and travelling round it — see
// `HELD_EDGE`.
const REDUCED_TURN_MS = 2400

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
// both scaled by the same 40/48, which keeps the wave's proportions: a
// 1.3 amplitude and a 12.5 wavelength. The wave count is that wavelength's
// share of the circle, rounded — eight. It is written as the number because
// the indeterminate ring's keyframes turn by it, and StyleX, which works
// those out as it compiles, cannot evaluate the rounding.
const WAVY_SIZE = 40
const RING_AMPLITUDE = 1.3
const WAVY_RADIUS = (WAVY_SIZE - THICKNESS) / 2 - RING_AMPLITUDE
const WAVY_CIRCUMFERENCE = 2 * Math.PI * WAVY_RADIUS
const RING_WAVES = 8

const REDUCED_MOTION = '@media (prefers-reduced-motion: reduce)'
const TOO_WIDE = `@container (inline-size > ${WAVE_REACH}px)`

// The paths the waves are drawn along, built once.
const DETERMINATE_WAVE = linearWave(WAVE_WAVELENGTH)
const INDETERMINATE_WAVE = linearWave(INDETERMINATE_WAVELENGTH)
const RING_WAVE = ringWave(0)
// The indeterminate ring's, a quarter of a wave on, so its crests stand
// mirrored about the top as the two halves the ring is drawn in do — see
// `riseOnWave`.
const HELD_RING_WAVE = ringWave(Math.PI / 2)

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

// The buffer's dots scroll by one pitch of the pattern and start again: the
// layer they are drawn on is a pitch wider than the track, and moves back by
// that pitch, which the compositor runs as it runs the bars — see `dots`.
const buffering = stylex.keyframes({
  from: { transform: 'translateX(0px)' },
  to: { transform: `translateX(${-THICKNESS * 2.5}px)` },
})

// The indeterminate ring is drawn from parts that only turn, as Material's
// own was before it, since a turn is something the compositor can run and a
// dash pattern is not: an arc whose dash grows and travels is redrawn on the
// main thread every frame, so it stood still whenever the page was busy.
//
// Each half of the ring is a clip, and inside it a window over the circle
// turns, showing the circle from the window's edge up to the top; the circle
// inside the window turns back by as much, so it holds still while the edge
// moves. The two halves mirror each other about the top, so the arc grows and
// shrinks either side of it. These are where the left half's edge stands, in
// degrees clockwise from three o'clock: the arc at its longest, Material's 270
// degrees, which is 75 of the circle's 100; at its shortest, 8 of them; and at
// the quarter it holds under reduced motion. Material contracts to 10 degrees
// rather than to 8 of 100; the page's rounded ends change what a short arc
// draws, since a round cap adds half the stroke at each end, and 10 degrees
// on the 40dp ring is 3px of arc inside a 7px capsule of 4px stroke — a dot
// rather than the sliver Material's square-cut ends give at the same angle.
// 8 is the shortest the cap still draws as an arc, and it is the floor for
// that reason rather than because the page names it.
const LONGEST_EDGE = 270 - (75 * 180) / 100
const SHORTEST_EDGE = 270 - (8 * 180) / 100
const HELD_EDGE = 270 - (25 * 180) / 100

// The arc growing and shrinking over the arc's duration: the left window's
// edge, and the circle inside it held still against it.
const growArc = stylex.keyframes({
  '0%': { transform: `rotate(${SHORTEST_EDGE}deg)` },
  '50%': { transform: `rotate(${LONGEST_EDGE}deg)` },
  '100%': { transform: `rotate(${SHORTEST_EDGE}deg)` },
})

const holdArc = stylex.keyframes({
  '0%': { transform: `rotate(${-SHORTEST_EDGE}deg)` },
  '50%': { transform: `rotate(${-LONGEST_EDGE}deg)` },
  '100%': { transform: `rotate(${-SHORTEST_EDGE}deg)` },
})

// Where the arc is. Material turns it in eight increments of 135 degrees
// rather than at a constant rate, each eased with the same curve the arc's
// growth uses and in step with it, so one end of the arc holds nearly still
// while the other runs, then the other way about; three full turns over the
// cycle, under the rotation's own single turn. 1080 degrees is three turns,
// so the loop has no seam.
const travelArc = stylex.keyframes({
  '0%': { transform: 'rotate(0deg)' },
  '12.5%': { transform: 'rotate(135deg)' },
  '25%': { transform: 'rotate(270deg)' },
  '37.5%': { transform: 'rotate(405deg)' },
  '50%': { transform: 'rotate(540deg)' },
  '62.5%': { transform: 'rotate(675deg)' },
  '75%': { transform: 'rotate(810deg)' },
  '87.5%': { transform: 'rotate(945deg)' },
  '100%': { transform: 'rotate(1080deg)' },
})

// The wavy ring's caps, which sit on the wave rather than on the circle it
// runs round. The wave is drawn as `RING_WAVES` crests of a cosine, so at the
// window's edge it stands `RING_AMPLITUDE` times the cosine of `RING_WAVES`
// times the edge's angle out from that circle. Two arms of half the
// amplitude, the first turned by that multiple of the angle and the second
// back by twice it, add up to exactly that and nothing across: the turns are
// the edge's own keyframes scaled, at the same times and on the same curve,
// so the cap is on the wave at every moment.
const riseOnWave = stylex.keyframes({
  '0%': { transform: `rotate(${RING_WAVES * SHORTEST_EDGE}deg)` },
  '50%': { transform: `rotate(${RING_WAVES * LONGEST_EDGE}deg)` },
  '100%': { transform: `rotate(${RING_WAVES * SHORTEST_EDGE}deg)` },
})

const returnOnWave = stylex.keyframes({
  '0%': { transform: `rotate(${-2 * RING_WAVES * SHORTEST_EDGE}deg)` },
  '50%': { transform: `rotate(${-2 * RING_WAVES * LONGEST_EDGE}deg)` },
  '100%': { transform: `rotate(${-2 * RING_WAVES * SHORTEST_EDGE}deg)` },
})

const spin = stylex.keyframes({
  to: { transform: 'rotate(360deg)' },
})

// The round caps on the indeterminate wave's windows. A window cuts the wave
// straight across, half a stroke inside its bar's end, and a dot of the
// stroke's width rides that cut, which rounds the end as a dash's round cap
// does. The dot moves with the cut as the window does — see `primaryTravel`
// — and has to stand at the wave's height under it, which is the amplitude
// times the sine of the cut's place in wavelengths. That place is the cut's
// share of the row times the row's width over the wavelength, and CSS cannot
// divide one length by another, so `WavyIndeterminateLine` measures the row
// and hands that ratio down as `--progress-wave-ratio`.
//
// The height is then made as the wavy ring makes its caps' — see
// `riseOnWave`: two arms of half the amplitude, the first turned by the
// wave's angle under the cut and the second back by twice it, add up to the
// amplitude times that angle's cosine and nothing across. The angle is the
// cut's place, so it is two moves added together, as the cut is: the bar's
// travel, as `rotate` on the travel's keyframes, and the end's shift either
// side of the bar's middle, as a `transform` on the shift's. Each runs at its
// bar keyframes' times and on their curves, with every value a share of the
// row turned into degrees by `--progress-cap-turn`, so the dot is on the wave
// at every moment. The first arm's turn is the ratio times 3.6, a share of
// the row being a hundredth of it and a wavelength 360 degrees; the second
// arm's is minus twice that. `--progress-cap-phase` is the rest of the angle,
// which does not move: the quarter turn from a cosine to the wave's sine,
// and, at the end of a bar, the cap's stroke the cut stands inside its end.
//
// The travel's keyframes start at the bar's middle before it moves — see
// `PRIMARY_MIDDLE` — and the shift's are half the bar's scale either side of
// it, the same numbers as `primaryStartShift` and `primaryEndShift`.
const primaryCapTravel = stylex.keyframes({
  '0%': {
    rotate:
      'calc(var(--progress-cap-turn) * -95.167 + var(--progress-cap-phase))',
  },
  '20%': {
    animationTimingFunction: 'cubic-bezier(0.5, 0, 0.701732, 0.495819)',
    rotate:
      'calc(var(--progress-cap-turn) * -95.167 + var(--progress-cap-phase))',
  },
  '59.15%': {
    animationTimingFunction: 'cubic-bezier(0.302435, 0.381352, 0.55, 0.956352)',
    rotate:
      'calc(var(--progress-cap-turn) * -11.4956 + var(--progress-cap-phase))',
  },
  '100%': {
    rotate:
      'calc(var(--progress-cap-turn) * 105.444 + var(--progress-cap-phase))',
  },
})

const primaryCapStart = stylex.keyframes({
  '0%': { transform: 'rotate(calc(var(--progress-cap-turn) * -4))' },
  '36.65%': {
    animationTimingFunction: 'cubic-bezier(0.334731, 0.12482, 0.785844, 1)',
    transform: 'rotate(calc(var(--progress-cap-turn) * -4))',
  },
  '69.15%': {
    animationTimingFunction: 'cubic-bezier(0.06, 0.11, 0.6, 1)',
    transform: 'rotate(calc(var(--progress-cap-turn) * -33.07395))',
  },
  '100%': { transform: 'rotate(calc(var(--progress-cap-turn) * -4))' },
})

const primaryCapEnd = stylex.keyframes({
  '0%': { transform: 'rotate(calc(var(--progress-cap-turn) * 4))' },
  '36.65%': {
    animationTimingFunction: 'cubic-bezier(0.334731, 0.12482, 0.785844, 1)',
    transform: 'rotate(calc(var(--progress-cap-turn) * 4))',
  },
  '69.15%': {
    animationTimingFunction: 'cubic-bezier(0.06, 0.11, 0.6, 1)',
    transform: 'rotate(calc(var(--progress-cap-turn) * 33.07395))',
  },
  '100%': { transform: 'rotate(calc(var(--progress-cap-turn) * 4))' },
})

const secondaryCapTravel = stylex.keyframes({
  '0%': {
    animationTimingFunction: 'cubic-bezier(0.15, 0, 0.515058, 0.409685)',
    rotate:
      'calc(var(--progress-cap-turn) * -4.8889 + var(--progress-cap-phase))',
  },
  '25%': {
    animationTimingFunction: 'cubic-bezier(0.31033, 0.284058, 0.8, 0.733712)',
    rotate:
      'calc(var(--progress-cap-turn) * 32.763 + var(--progress-cap-phase))',
  },
  '48.35%': {
    animationTimingFunction: 'cubic-bezier(0.4, 0.627035, 0.6, 0.902026)',
    rotate:
      'calc(var(--progress-cap-turn) * 79.4973 + var(--progress-cap-phase))',
  },
  '100%': {
    rotate:
      'calc(var(--progress-cap-turn) * 155.3891 + var(--progress-cap-phase))',
  },
})

const secondaryCapStart = stylex.keyframes({
  '0%': {
    animationTimingFunction:
      'cubic-bezier(0.205028, 0.057051, 0.57661, 0.453971)',
    transform: 'rotate(calc(var(--progress-cap-turn) * -4))',
  },
  '19.15%': {
    animationTimingFunction:
      'cubic-bezier(0.152313, 0.196432, 0.648374, 1.00432)',
    transform: 'rotate(calc(var(--progress-cap-turn) * -22.8552))',
  },
  '44.15%': {
    animationTimingFunction:
      'cubic-bezier(0.257759, -0.003163, 0.211762, 1.38179)',
    transform: 'rotate(calc(var(--progress-cap-turn) * -36.398))',
  },
  '100%': { transform: 'rotate(calc(var(--progress-cap-turn) * -4))' },
})

const secondaryCapEnd = stylex.keyframes({
  '0%': {
    animationTimingFunction:
      'cubic-bezier(0.205028, 0.057051, 0.57661, 0.453971)',
    transform: 'rotate(calc(var(--progress-cap-turn) * 4))',
  },
  '19.15%': {
    animationTimingFunction:
      'cubic-bezier(0.152313, 0.196432, 0.648374, 1.00432)',
    transform: 'rotate(calc(var(--progress-cap-turn) * 22.8552))',
  },
  '44.15%': {
    animationTimingFunction:
      'cubic-bezier(0.257759, -0.003163, 0.211762, 1.38179)',
    transform: 'rotate(calc(var(--progress-cap-turn) * 36.398))',
  },
  '100%': { transform: 'rotate(calc(var(--progress-cap-turn) * 4))' },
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
  // The wave inside a window, turned back as far as the window turns so it
  // holds still — see `growArc`. Under reduced motion it holds the quarter.
  // Only the wavy ring takes it: the flat ring's circle looks the same at
  // every turn, so turning it back would change nothing on the screen.
  arcHold: {
    animationDuration: `${ARC_MS}ms`,
    animationIterationCount: 'infinite',
    animationName: { default: holdArc, [REDUCED_MOTION]: 'none' },
    animationTimingFunction: RING_EASING,
    transform: { default: null, [REDUCED_MOTION]: `rotate(${-HELD_EDGE}deg)` },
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
  // The second of the ring's three animations: the arc's place, stepped round
  // the circle — see `travelArc`. Under reduced motion it stays put, and the
  // rotation alone turns the held quarter.
  arcTravel: {
    animationDuration: `${CYCLE_MS}ms`,
    animationIterationCount: 'infinite',
    animationName: { default: travelArc, [REDUCED_MOTION]: 'none' },
    animationTimingFunction: RING_EASING,
  },
  // The first: a window's edge and the cap riding it, which is the arc's
  // length — see `growArc`. Under reduced motion the edge holds a quarter of
  // the circle.
  arcTurn: {
    animationDuration: `${ARC_MS}ms`,
    animationIterationCount: 'infinite',
    animationName: { default: growArc, [REDUCED_MOTION]: 'none' },
    animationTimingFunction: RING_EASING,
    transform: { default: null, [REDUCED_MOTION]: `rotate(${HELD_EDGE}deg)` },
  },
  // Each of the two arms that lift a wavy ring's cap onto the wave: half the
  // amplitude, as a share of the box — see `riseOnWave`.
  capArm: {
    transform: `translateX(${(RING_AMPLITUDE / 2 / WAVY_SIZE) * 100}%)`,
  },
  // A round cap on the indeterminate wave — see `primaryCapTravel`. The
  // first arm's turn is the ratio times 3.6 degrees for each share of the
  // row, and the second's minus twice that, phase and all.
  capArmOnLine: {
    boxSizing: 'border-box',
    left: 0,
    position: 'absolute',
    top: 0,
    transform: `translateY(${WAVE_AMPLITUDE / 2}px)`,
  },
  // The dot: the stroke's width, with its middle on the point the arms
  // reach.
  capDot: {
    blockSize: `${THICKNESS}px`,
    boxSizing: 'border-box',
    display: 'block',
    inlineSize: `${THICKNESS}px`,
    left: `${-THICKNESS / 2}px`,
    overflow: 'visible',
    position: 'absolute',
    top: `${-THICKNESS / 2}px`,
  },
  // At a bar's end the cut stands a stroke's width further back along the
  // wave than at its start, and a stroke is a fifth of its wavelength.
  capEndPhase: {
    '--progress-cap-phase': `${90 - (360 * THICKNESS) / INDETERMINATE_WAVELENGTH}deg`,
  },
  capEndReturnPhase: {
    '--progress-cap-phase': `${-2 * (90 - (360 * THICKNESS) / INDETERMINATE_WAVELENGTH)}deg`,
  },
  // Out from the middle to the circle the arc is drawn round, as a share of
  // the box.
  capOnCircle: {
    transform: `translateX(${(RADIUS / CIRCULAR_SIZE) * 100}%)`,
  },
  capOnWave: {
    transform: `translateX(${(WAVY_RADIUS / WAVY_SIZE) * 100}%)`,
  },
  capPoint: {
    animationDuration: `${INDETERMINATE_MS}ms, ${INDETERMINATE_MS}ms`,
    animationIterationCount: 'infinite, infinite',
    animationTimingFunction: 'linear, linear',
    blockSize: 0,
    boxSizing: 'border-box',
    inlineSize: 0,
    insetBlockStart: '50%',
    position: 'absolute',
  },
  capReturn: {
    animationDuration: `${ARC_MS}ms`,
    animationIterationCount: 'infinite',
    animationName: { default: returnOnWave, [REDUCED_MOTION]: 'none' },
    animationTimingFunction: RING_EASING,
    transform: { default: null, [REDUCED_MOTION]: 'rotate(-180deg)' },
  },
  capReturnOnLine: {
    '--progress-cap-turn': 'calc(var(--progress-wave-ratio) * -7.2deg)',
  },
  // The arms' turns. Under reduced motion the ring is drawn flat, and the
  // arms stand at right angles to the radius and back, which adds up to
  // nothing, so the cap is on the circle.
  capRise: {
    animationDuration: `${ARC_MS}ms`,
    animationIterationCount: 'infinite',
    animationName: { default: riseOnWave, [REDUCED_MOTION]: 'none' },
    animationTimingFunction: RING_EASING,
    transform: { default: null, [REDUCED_MOTION]: 'rotate(90deg)' },
  },
  capRiseOnLine: {
    '--progress-cap-turn': 'calc(var(--progress-wave-ratio) * 3.6deg)',
  },
  // The phase at a bar's start: a quarter turn, from the arms' cosine to the
  // wave's sine.
  capStartPhase: {
    '--progress-cap-phase': '90deg',
  },
  capStartReturnPhase: {
    '--progress-cap-phase': '-180deg',
  },
  // The two turns of an arm, on the bar's keyframes, and moved over its 2s.
  capTurnMotion: {
    animationDuration: `${INDETERMINATE_MS}ms, ${INDETERMINATE_MS}ms`,
    animationIterationCount: 'infinite, infinite',
    animationTimingFunction: 'linear, linear',
    blockSize: 0,
    boxSizing: 'border-box',
    inlineSize: 0,
    left: 0,
    position: 'absolute',
    top: 0,
  },
  // Where a cap rides: a point at the middle of the row, carried with the
  // window's cut by the same two moves over the bars' 2s — see
  // `wavePrimaryStart`.
  // A cap before the row is measured, which server-rendered markup is until
  // it hydrates: with no ratio its turns resolve to none and the dot would
  // run along the wave's trough, so it is not drawn until it can be placed.
  capUnmeasured: {
    visibility: 'hidden',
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
  },
  // How wide the ring is drawn. The circle inside keeps its 40 user units,
  // so the stroke and the gap scale with it rather than needing numbers of
  // their own — a ring in a button is the button's own type size.
  circularSize: (size: string) => ({
    blockSize: size,
    inlineSize: size,
  }),
  // The scrolling dots beyond the buffer: the track's colour, at half the
  // thickness, one pitch of five apart, drawn on a layer a pitch wider than
  // the room they fill, which clips it, so the layer can move back a pitch
  // and start again — see `buffering`. Under reduced motion they hold still
  // as a pattern, which says "not loaded yet" just as well.
  //
  // Under forced colours the buffer draws nothing, the dots and the solid
  // part before them alike, since both are the track's own colour and the
  // mode draws the track as its edge alone. What the line keeps there is the
  // value, in `Highlight`, which is the one thing a reader has to have.
  dots: {
    blockSize: '100%',
    boxSizing: 'border-box',
    flexGrow: 1,
    minInlineSize: 0,
    overflow: 'hidden',
    position: 'relative',
  },
  // The dots under `inherit`, in the quarter of the surrounding colour that
  // `indicatorStyles.inheritTrack` gives the rest of the track. Written out
  // rather than drawn from that style, since the colour here sits inside a
  // gradient; the buffer's test holds the two to the same colour.
  dotsInherit: {
    backgroundImage: `radial-gradient(circle at ${THICKNESS / 2}px 50%, color-mix(in srgb, currentColor 25%, transparent) ${THICKNESS / 2}px, transparent ${THICKNESS / 2}px)`,
  },
  dotsLayer: {
    animationDuration: `${BUFFER_MS}ms`,
    animationIterationCount: 'infinite',
    animationName: { default: buffering, [REDUCED_MOTION]: 'none' },
    animationTimingFunction: 'linear',
    backgroundImage: `radial-gradient(circle at ${THICKNESS / 2}px 50%, ${colors.container} ${THICKNESS / 2}px, transparent ${THICKNESS / 2}px)`,
    backgroundRepeat: 'repeat-x',
    backgroundSize: `${THICKNESS * 2.5}px ${THICKNESS}px`,
    boxSizing: 'border-box',
    insetBlock: 0,
    insetInlineStart: 0,
    position: 'absolute',
    // Mirrored under a right-to-left writing mode, so the dots scroll toward
    // the inline start there too, as Material's do. `scale` rather than
    // `transform`, which the scroll animates: the two compose, and the layer
    // starts at the inline start, so its spare pitch is on the side it moves
    // away from.
    scale: { ':dir(rtl)': '-1 1', default: null },
    width: `calc(100% + ${THICKNESS * 2.5}px)`,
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
  primaryCapEndTurn: {
    animationName: `${primaryCapTravel}, ${primaryCapEnd}`,
  },
  primaryCapStartTurn: {
    animationName: `${primaryCapTravel}, ${primaryCapStart}`,
  },
  // The indeterminate ring's box, the container its layers are measured in.
  ringBox: {
    boxSizing: 'border-box',
    containerType: 'inline-size',
    display: 'block',
    flexShrink: 0,
    position: 'relative',
  },
  // A half of the ring: the left half and a hair past the middle, so the two
  // halves overlap at the top, where the arc always is, and the
  // antialiased edges of the two clips never leave a seam through it.
  ringHalf: {
    boxSizing: 'border-box',
    insetBlock: 0,
    left: 0,
    overflow: 'hidden',
    position: 'absolute',
    width: 'calc(50% + 1px)',
  },
  // One of the ring's layers: the whole box, whatever holds it, and turned
  // about its middle. Physical rather than logical, as the ring turns the
  // same way in either writing direction.
  ringLayer: {
    blockSize: '100%',
    boxSizing: 'border-box',
    display: 'block',
    insetBlockStart: 0,
    left: 0,
    position: 'absolute',
    width: '100cqi',
  },
  // The right half, the left one mirrored about the top.
  ringMirror: {
    transform: 'scaleX(-1)',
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
  // The window: the lower half of the box, turned about the middle of its
  // top edge, which is the ring's middle, so it shows half the circle from
  // the angle it is turned to — see `growArc`.
  ringWindow: {
    blockSize: '50%',
    boxSizing: 'border-box',
    insetBlockStart: '50%',
    left: 0,
    overflow: 'hidden',
    position: 'absolute',
    transformOrigin: '50% 0',
    width: '100cqi',
  },
  // The circle inside a window: the whole box again, from the window's top
  // edge, which is the box's middle.
  ringWindowContent: {
    blockSize: '200%',
    insetBlockStart: '-100%',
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
  secondaryCapEndTurn: {
    animationName: `${secondaryCapTravel}, ${secondaryCapEnd}`,
  },
  secondaryCapStartTurn: {
    animationName: `${secondaryCapTravel}, ${secondaryCapStart}`,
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
  // The indeterminate line's wave is drawn whole and shown through a window
  // per bar, which the compositor can move where it cannot move a dash: two
  // clips, the first from half a stroke inside the bar's start onward and
  // the second, inside it, up to half a stroke inside the bar's end, each
  // placed and moved as the track's pieces are — see `primaryTravel` — and
  // each handing its contents back to the row's frame, as
  // `trackBeforeSecondaryFrame` does, so the wave holds still while the
  // windows cross it. The half strokes are where a dash's round caps would
  // start, and a dot rides each — see `primaryCapTravel`.
  waveClip: {
    inlineSize: `${TRACK_REACH}cqi`,
    overflow: 'hidden',
  },
  // The wave inside the windows, across the row.
  waveContent: {
    blockSize: '100%',
    boxSizing: 'border-box',
    display: 'block',
    inlineSize: '100%',
    overflow: 'hidden',
  },
  // A wave lying down, at either end of a determinate value.
  waveFlat: {
    opacity: 0,
  },
  waveInk: {
    stroke: { default: colors.accent, [FORCED_COLORS]: 'Highlight' },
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
  // Where each window's cuts are, and the frames handing their contents
  // back: the bar's middle before it moves, the half scale on either side of
  // it, and the half stroke inside it — see `waveClip`. A cap's point stands
  // where its cut does.
  wavePrimaryEnd: {
    animationName: `${primaryTravel}, ${primaryEndShift}`,
    left: `calc(${PRIMARY_MIDDLE - TRACK_REACH}cqi - ${THICKNESS / 2}px)`,
  },
  wavePrimaryEndFrame: {
    animationName: `${primaryReturn}, ${primaryStartShift}`,
    left: `calc(${TRACK_REACH - PRIMARY_MIDDLE}cqi + ${THICKNESS / 2}px)`,
  },
  wavePrimaryEndPoint: {
    animationName: `${primaryTravel}, ${primaryEndShift}`,
    left: `calc(${PRIMARY_MIDDLE}cqi - ${THICKNESS / 2}px)`,
  },
  wavePrimaryStart: {
    animationName: `${primaryTravel}, ${primaryStartShift}`,
    left: `calc(${PRIMARY_MIDDLE}cqi + ${THICKNESS / 2}px)`,
  },
  wavePrimaryStartFrame: {
    animationName: `${primaryReturn}, ${primaryEndShift}`,
    left: `calc(${-PRIMARY_MIDDLE}cqi - ${THICKNESS / 2}px)`,
  },
  // The row's width over the indeterminate wavelength, which turns a share
  // of the row into degrees along the wave — see `primaryCapTravel`.
  waveRatio: (ratio: string) => ({
    '--progress-wave-ratio': ratio,
  }),
  waveSecondaryEnd: {
    animationName: `${secondaryTravel}, ${secondaryEndShift}`,
    left: `calc(${SECONDARY_MIDDLE - TRACK_REACH}cqi - ${THICKNESS / 2}px)`,
  },
  waveSecondaryEndFrame: {
    animationName: `${secondaryReturn}, ${secondaryStartShift}`,
    left: `calc(${TRACK_REACH - SECONDARY_MIDDLE}cqi + ${THICKNESS / 2}px)`,
  },
  waveSecondaryEndPoint: {
    animationName: `${secondaryTravel}, ${secondaryEndShift}`,
    left: `calc(${SECONDARY_MIDDLE}cqi - ${THICKNESS / 2}px)`,
  },
  waveSecondaryStart: {
    animationName: `${secondaryTravel}, ${secondaryStartShift}`,
    left: `calc(${SECONDARY_MIDDLE}cqi + ${THICKNESS / 2}px)`,
  },
  waveSecondaryStartFrame: {
    animationName: `${secondaryReturn}, ${secondaryEndShift}`,
    left: `calc(${-SECONDARY_MIDDLE}cqi - ${THICKNESS / 2}px)`,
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
  if (isIndeterminate) {
    return (
      <IndeterminateRing diameter={diameter} inherit={inherit} wavy={wavy} />
    )
  }
  const size = wavy ? WAVY_SIZE : CIRCULAR_SIZE
  const radius = wavy ? WAVY_RADIUS : RADIUS
  const circumference = wavy ? WAVY_CIRCUMFERENCE : CIRCUMFERENCE
  const arcs = arcsFor(percentage, circumference)
  const waving = wavy && isWaving(percentage)

  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${size} ${size}`}
      {...stylex.props(styles.circular, styles.circularSize(diameter))}
    >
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
      <circle
        cx={size / 2}
        cy={size / 2}
        fill="none"
        r={radius}
        strokeDasharray={arcs.active.strokeDasharray}
        strokeDashoffset={arcs.active.strokeDashoffset}
        strokeLinecap={arcs.active.strokeLinecap}
        strokeWidth={THICKNESS}
        {...stylex.props(
          styles.arcMotion,
          styles.arcActive,
          inherit && indicatorStyles.inheritActive,
          wavy && styles.arcFade,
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
          pathLength={circumference}
          strokeDasharray={arcs.active.strokeDasharray}
          strokeLinecap={arcs.active.strokeLinecap}
          strokeWidth={THICKNESS}
          {...stylex.props(
            styles.arcMotion,
            styles.arcActive,
            styles.arcFade,
            inherit && indicatorStyles.inheritActive,
            styles.ringWave,
            !waving && styles.waveFlat,
          )}
        />
      ) : null}
    </svg>
  )
}

// The indeterminate ring: a whole ring of track, and over it the arc, built
// from parts that only turn — see `LONGEST_EDGE`. Outermost to innermost:
// the rotation, the arc's travel round the circle, then the two halves, the
// right one the left mirrored. In each half a window shows the circle from
// its edge, and a cap rides the edge, since a window cuts the arc straight
// across and the page's ends are round: a dot of the stroke's width, turned
// with the window and set out on the circle — or, on the wavy ring, lifted
// onto the wave by `riseOnWave`'s two arms.
function IndeterminateRing({
  diameter,
  inherit,
  wavy,
}: {
  diameter: string
  inherit: boolean
  wavy: boolean
}) {
  const size = wavy ? WAVY_SIZE : CIRCULAR_SIZE
  const radius = wavy ? WAVY_RADIUS : RADIUS
  const viewBox = `0 0 ${size} ${size}`
  const ink = [styles.arcActive, inherit && indicatorStyles.inheritActive]
  const dot = (
    <svg
      aria-hidden="true"
      viewBox={viewBox}
      {...stylex.props(styles.ringLayer)}
    >
      <circle
        cx={size / 2}
        cy={size / 2}
        fill="none"
        r={THICKNESS / 4}
        strokeWidth={THICKNESS / 2}
        {...stylex.props(ink)}
      />
    </svg>
  )
  const half = (
    <div {...stylex.props(styles.ringHalf)}>
      <div {...stylex.props(styles.ringWindow, styles.arcTurn)}>
        <div
          {...stylex.props(
            styles.ringLayer,
            styles.ringWindowContent,
            wavy && styles.arcHold,
          )}
        >
          <svg
            aria-hidden="true"
            viewBox={viewBox}
            {...stylex.props(styles.ringLayer)}
          >
            <circle
              cx={size / 2}
              cy={size / 2}
              fill="none"
              r={radius}
              strokeWidth={THICKNESS}
              {...stylex.props(ink, wavy && styles.flatUnderWave)}
            />
            {wavy ? (
              <path
                d={HELD_RING_WAVE}
                fill="none"
                strokeWidth={THICKNESS}
                {...stylex.props(ink, styles.ringWave)}
              />
            ) : null}
          </svg>
        </div>
      </div>
      <div {...stylex.props(styles.ringLayer, styles.arcTurn)}>
        <div
          {...stylex.props(
            styles.ringLayer,
            wavy ? styles.capOnWave : styles.capOnCircle,
          )}
        >
          {wavy ? (
            <div {...stylex.props(styles.ringLayer, styles.capRise)}>
              <div {...stylex.props(styles.ringLayer, styles.capArm)}>
                <div {...stylex.props(styles.ringLayer, styles.capReturn)}>
                  <div {...stylex.props(styles.ringLayer, styles.capArm)}>
                    {dot}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            dot
          )}
        </div>
      </div>
    </div>
  )

  return (
    <div
      aria-hidden="true"
      {...stylex.props(styles.ringBox, styles.circularSize(diameter))}
    >
      <svg
        aria-hidden="true"
        viewBox={viewBox}
        {...stylex.props(styles.ringLayer)}
      >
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
      </svg>
      <div {...stylex.props(styles.ringLayer, styles.circularIndeterminate)}>
        <div {...stylex.props(styles.ringLayer, styles.arcTravel)}>
          {half}
          <div {...stylex.props(styles.ringLayer, styles.ringMirror)}>
            {half}
          </div>
        </div>
      </div>
    </div>
  )
}

// The indeterminate wave over the line: the wave shown through a window per
// bar, and a round cap riding each end of each window — see `waveClip` and
// `primaryCapTravel`. The caps need the row's width in wavelengths, which
// CSS cannot work out from a length, so it is measured here before the first
// paint and again whenever the row changes size. A row that is not drawn —
// under reduced motion, or wider than the wave reaches — has no width to
// read, and draws no wave to need one.
//
// A new ratio alone does not reach a running cap. Chromium hands the
// compositor a copy of an animation's keyframes with their values resolved
// when it starts, and a change of the custom property they read does not
// renew that copy, after a resize of the row's container or of the viewport
// alike: traced through a long task, the dots stayed on the old ratio, up to
// the wave's whole height off it. So the caps are mounted afresh for each
// ratio, which starts their animations on the new one, and are then given the
// start time of the windows' animations, which kept running, so they stay with
// their bars.
//
// The start time rather than the current time, because a new animation waits
// for its first frame before it plays. Its current time, set in that wait,
// holds until the frame arrives, and only then does it start counting from
// it, while the windows' time has moved on: on a busy page the caps fell a
// frame or two behind the wave. Setting the start time ends the wait at once,
// so the caps share the windows' start on the same timeline and draw the same
// time on every frame. A window still waiting for its own first frame has no
// start time yet, and its current time is the one there is to copy.
function IndeterminateWave({ inherit }: { inherit: boolean }) {
  const lineRef = useRef<HTMLDivElement>(null)
  const [ratio, setRatio] = useState<number>()

  useLayoutEffect(() => {
    const line = lineRef.current
    if (line === null) {
      return undefined
    }
    const measure = () => {
      // A row that is not laid out, under an ancestor with no box, reads
      // back its specified `100%` rather than a length, so it is measured
      // only once it has a box.
      if (line.getClientRects().length === 0) {
        return
      }
      const width = Number.parseFloat(getComputedStyle(line).inlineSize)
      if (Number.isFinite(width) && width > 0) {
        // Rounded, so a row resized by a fraction of a pixel draws nothing
        // again.
        setRatio(Math.round((width / INDETERMINATE_WAVELENGTH) * 1000) / 1000)
      }
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(line)
    return () => {
      observer.disconnect()
    }
  }, [])

  // Every animation of the windows and the caps runs on the same cycle from
  // the same start, so a window's start is where the caps' new animations
  // belong.
  useLayoutEffect(() => {
    const line = lineRef.current
    // Hidden caps have nothing to keep up with; they are set when the ratio
    // they wait for arrives and mounts them again.
    if (line === null || ratio === undefined) {
      return
    }
    const windowAnimation = line.firstElementChild
      ?.getAnimations({ subtree: true })
      .at(0)
    if (windowAnimation === undefined) {
      return
    }
    const { currentTime, startTime } = windowAnimation
    for (const cap of [...line.children].slice(2)) {
      for (const animation of cap.getAnimations({ subtree: true })) {
        if (startTime !== null) {
          animation.startTime = startTime
        } else if (currentTime !== null) {
          animation.currentTime = currentTime
        }
      }
    }
  }, [ratio])

  return (
    <div
      aria-hidden="true"
      ref={lineRef}
      {...stylex.props(
        styles.waveLine,
        ratio === undefined ? null : styles.waveRatio(String(ratio)),
      )}
    >
      {waveWindow(
        [styles.wavePrimaryStart, styles.wavePrimaryStartFrame],
        [styles.wavePrimaryEnd, styles.wavePrimaryEndFrame],
        inherit,
      )}
      {waveWindow(
        [styles.waveSecondaryStart, styles.waveSecondaryStartFrame],
        [styles.waveSecondaryEnd, styles.waveSecondaryEndFrame],
        inherit,
      )}
      <Fragment key={ratio ?? 'unmeasured'}>
        {waveCap(
          styles.wavePrimaryStart,
          styles.primaryCapStartTurn,
          'start',
          inherit,
          ratio !== undefined,
        )}
        {waveCap(
          styles.wavePrimaryEndPoint,
          styles.primaryCapEndTurn,
          'end',
          inherit,
          ratio !== undefined,
        )}
        {waveCap(
          styles.waveSecondaryStart,
          styles.secondaryCapStartTurn,
          'start',
          inherit,
          ratio !== undefined,
        )}
        {waveCap(
          styles.waveSecondaryEndPoint,
          styles.secondaryCapEndTurn,
          'end',
          inherit,
          ratio !== undefined,
        )}
      </Fragment>
    </div>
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
    // them, under the wave shown where those bars are.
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
        <IndeterminateWave inherit={inherit} />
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
          <span {...stylex.props(styles.dots)}>
            <span
              {...stylex.props(styles.dotsLayer, inherit && styles.dotsInherit)}
            />
          </span>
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
// clockwise as the circle's own dashes do, `phase` into its first wave.
function ringWave(phase: number) {
  const points = RING_WAVES * 20
  const centre = WAVY_SIZE / 2
  let path = ''
  for (let index = 0; index < points; index++) {
    const angle = (index / points) * 2 * Math.PI
    const radius =
      WAVY_RADIUS + RING_AMPLITUDE * Math.sin(RING_WAVES * angle + phase)
    path += `${index === 0 ? 'M' : 'L'}${round(centre + radius * Math.cos(angle))} ${round(centre + radius * Math.sin(angle))}`
  }
  return `${path}Z`
}

// Three decimal places, which keeps the paths short without moving a point
// by anything a screen could show.
function round(value: number) {
  return Math.round(value * 1000) / 1000
}

// One round cap on the indeterminate wave: a point carried with a window's
// cut, and the two arms that lift a dot from it onto the wave, each turned by
// the bar's two moves, with the phase of the bar end it rides — see
// `primaryCapTravel`.
function waveCap(
  point: stylex.StyleXStyles,
  turn: stylex.StyleXStyles,
  edge: 'end' | 'start',
  inherit: boolean,
  measured: boolean,
) {
  return (
    <span
      {...stylex.props(
        styles.capPoint,
        point,
        measured ? null : styles.capUnmeasured,
      )}
    >
      <span
        {...stylex.props(
          styles.capTurnMotion,
          turn,
          styles.capRiseOnLine,
          edge === 'start' ? styles.capStartPhase : styles.capEndPhase,
        )}
      >
        <span {...stylex.props(styles.capArmOnLine)}>
          <span
            {...stylex.props(
              styles.capTurnMotion,
              turn,
              styles.capReturnOnLine,
              edge === 'start'
                ? styles.capStartReturnPhase
                : styles.capEndReturnPhase,
            )}
          >
            <span {...stylex.props(styles.capArmOnLine)}>
              <svg
                aria-hidden="true"
                viewBox={`0 0 ${THICKNESS} ${THICKNESS}`}
                {...stylex.props(styles.capDot)}
              >
                <circle
                  cx={THICKNESS / 2}
                  cy={THICKNESS / 2}
                  fill="none"
                  r={THICKNESS / 4}
                  strokeWidth={THICKNESS / 2}
                  {...stylex.props(
                    styles.waveInk,
                    inherit && indicatorStyles.inheritActive,
                  )}
                />
              </svg>
            </span>
          </span>
        </span>
      </span>
    </span>
  )
}

// One bar's window onto the indeterminate wave: the clip from the bar's start
// and the frame handing it back to the row, then the clip up to the bar's end
// and its frame, with the whole wave inside — see `waveClip`.
function waveWindow(
  start: [stylex.StyleXStyles, stylex.StyleXStyles],
  end: [stylex.StyleXStyles, stylex.StyleXStyles],
  inherit: boolean,
) {
  return (
    <span {...stylex.props(styles.trackMotion, styles.waveClip, start[0])}>
      <span {...stylex.props(styles.trackMotion, styles.trackFrame, start[1])}>
        <span {...stylex.props(styles.trackMotion, styles.waveClip, end[0])}>
          <span
            {...stylex.props(styles.trackMotion, styles.trackFrame, end[1])}
          >
            <svg aria-hidden="true" {...stylex.props(styles.waveContent)}>
              <path
                d={INDETERMINATE_WAVE.path}
                fill="none"
                strokeWidth={THICKNESS}
                {...stylex.props(
                  styles.waveInk,
                  inherit && indicatorStyles.inheritActive,
                )}
              />
            </svg>
          </span>
        </span>
      </span>
    </span>
  )
}

export type {
  ProgressIndicatorProps,
  ProgressIndicatorShape,
  ProgressIndicatorTone,
  ProgressIndicatorVariant,
}

export default ProgressIndicator
