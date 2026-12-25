import * as stylex from '@stylexjs/stylex'

import { colors } from '../tokens/design.tokens.stylex'

// The indeterminate ring's styles: Material Design's choreography in Kanso's
// colours, for ProgressIndicator, whose header says where the numbers come
// from, and for the ring a pending button draws.
//
// Apart from ./index.tsx so that file exports components alone, which is
// what keeps fast refresh working for it.

/**
 * The circle the arc is cut from, in the units of its `viewBox`: the box, the
 * stroke, and the radius that keeps the stroke inside the box. The progress
 * indicator's own drawings write the same numbers again, since StyleX will
 * not follow an import to a module that is not a theme to reach one.
 */
const CIRCULAR_SIZE = 40
const THICKNESS = 4
const RADIUS = (CIRCULAR_SIZE - THICKNESS) / 2

// Windows High Contrast and the rest of the forced-colours modes, spelled
// here for the reason src/field/styles.ts records.
const FORCED_COLORS = '@media (forced-colors: active)'
const REDUCED_MOTION = '@media (prefers-reduced-motion: reduce)'

// The ring's timings. The arc is 1333ms; a full cycle is four of them; and
// the rotation is the arc scaled by 360/306, which is the arc's start
// rotation plus the circle less the arc's size.
const ARC_MS = 1333
const CYCLE_MS = ARC_MS * 4
const ROTATE_MS = Math.round((ARC_MS * 360) / 306)
const RING_EASING = 'cubic-bezier(0.4, 0, 0.2, 1)'

// What the ring does under `prefers-reduced-motion`: Kanso's spinner, one
// turn every 2.4s, with the arc held at a quarter of the circle rather than
// growing, shrinking and travelling round it — see `HELD_EDGE`.
const REDUCED_TURN_MS = 2400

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

const spin = stylex.keyframes({
  to: { transform: 'rotate(360deg)' },
})

const ringStyles = stylex.create({
  arcActive: {
    stroke: { default: colors.accent, [FORCED_COLORS]: 'Highlight' },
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
  // Out from the middle to the circle the arc is drawn round, as a share of
  // the box.
  capOnCircle: {
    transform: `translateX(${(RADIUS / CIRCULAR_SIZE) * 100}%)`,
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
  // The indicator holding the ring. It is its own size rather than the room
  // it is given: as wide as the wider of its ring and its label row, 6px
  // apart, and set in a line like a word, so two rings in a block sit side by
  // side and a ring sized in `em` sits in the text it is sized to, its middle
  // on the text's as an inline icon's is. The label row spans that width, so
  // a value ends it as it ends a line's; the ring has a size of its own and
  // stays at the start. In a flex or grid parent, where every ring here is
  // drawn, it is laid out as an item and the inline half changes nothing.
  root: {
    boxSizing: 'border-box',
    display: 'inline-flex',
    flexDirection: 'column',
    gap: '6px',
    inlineSize: 'auto',
    verticalAlign: 'middle',
  },
})

export { CIRCULAR_SIZE, RADIUS, ringStyles, THICKNESS }
