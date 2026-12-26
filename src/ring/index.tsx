import type { ReactNode } from 'react'

import * as stylex from '@stylexjs/stylex'

import { toneStyles } from '../indicator/tone'
import { CIRCULAR_SIZE, RADIUS, ringStyles, THICKNESS } from './styles'

// The ring drawn while the length of the work is unknown. ProgressIndicator
// draws it for its circular form, whose header says what it follows, a pending
// Button or IconButton draws it over its label, and a collection draws it in
// the row that loads more. Apart from all of them, so a button or a list takes
// the ring alone: importing the component for it brought each the line, the
// wave, the buffer and the determinate ring as well.

/** The middle of the box, and the box, in the units the ring is drawn in. */
const CENTRE = CIRCULAR_SIZE / 2
const VIEW_BOX = `0 0 ${CIRCULAR_SIZE} ${CIRCULAR_SIZE}`

/**
 * What a ring drawn as a wave puts in place of the circle. Handed in by the
 * progress indicator, the one component that draws a wave, so that nothing of
 * it is here.
 */
type RingWave = {
  /** Lifts a cap's dot from the circle the wave runs round onto the wave. */
  cap: (dot: ReactNode) => ReactNode
  /** Sets the cap out from the middle onto that circle. */
  capStyle: stylex.StyleXStyles
  /** What the flat circle beneath the wave wears. */
  circleStyle: stylex.StyleXStyles
  /** Turns the wave back inside its window, so it holds still. */
  holdStyle: stylex.StyleXStyles
  path: ReactNode
  /** The radius of the circle the wave runs round. */
  radius: number
}

/**
 * A whole ring of track, and over it the arc, built from parts that only turn
 * — see `LONGEST_EDGE` in ./styles.ts. Outermost to innermost: the rotation,
 * the arc's travel round the circle, then the two halves, the right one the
 * left mirrored. In each half a window shows the circle from its edge, and a
 * cap rides the edge, since a window cuts the arc straight across and the
 * page's ends are round: a dot of the stroke's width, turned with the window
 * and set out on the circle, or lifted onto the wave.
 */
function IndeterminateRing({
  diameter,
  inherit,
  wave,
}: {
  diameter: string
  inherit: boolean
  wave?: RingWave
}) {
  const radius = wave?.radius ?? RADIUS
  const ink = [ringStyles.arcActive, inherit && toneStyles.inheritActive]
  const dot = (
    <svg
      aria-hidden="true"
      viewBox={VIEW_BOX}
      {...stylex.props(ringStyles.ringLayer)}
    >
      <circle
        cx={CENTRE}
        cy={CENTRE}
        fill="none"
        r={THICKNESS / 4}
        strokeWidth={THICKNESS / 2}
        {...stylex.props(ink)}
      />
    </svg>
  )
  const half = (
    <div {...stylex.props(ringStyles.ringHalf)}>
      <div {...stylex.props(ringStyles.ringWindow, ringStyles.arcTurn)}>
        <div
          {...stylex.props(
            ringStyles.ringLayer,
            ringStyles.ringWindowContent,
            wave?.holdStyle,
          )}
        >
          <svg
            aria-hidden="true"
            viewBox={VIEW_BOX}
            {...stylex.props(ringStyles.ringLayer)}
          >
            <circle
              cx={CENTRE}
              cy={CENTRE}
              fill="none"
              r={radius}
              strokeWidth={THICKNESS}
              {...stylex.props(ink, wave?.circleStyle)}
            />
            {wave?.path}
          </svg>
        </div>
      </div>
      <div {...stylex.props(ringStyles.ringLayer, ringStyles.arcTurn)}>
        <div
          {...stylex.props(
            ringStyles.ringLayer,
            wave?.capStyle ?? ringStyles.capOnCircle,
          )}
        >
          {wave === undefined ? dot : wave.cap(dot)}
        </div>
      </div>
    </div>
  )

  return (
    <div
      aria-hidden="true"
      {...stylex.props(ringStyles.ringBox, ringStyles.circularSize(diameter))}
    >
      <svg
        aria-hidden="true"
        viewBox={VIEW_BOX}
        {...stylex.props(ringStyles.ringLayer)}
      >
        <circle
          cx={CENTRE}
          cy={CENTRE}
          fill="none"
          r={radius}
          strokeWidth={THICKNESS}
          {...stylex.props(
            ringStyles.ringTrack,
            inherit && toneStyles.inheritTrack,
          )}
        />
      </svg>
      <div
        {...stylex.props(
          ringStyles.ringLayer,
          ringStyles.circularIndeterminate,
        )}
      >
        <div {...stylex.props(ringStyles.ringLayer, ringStyles.arcTravel)}>
          {half}
          <div {...stylex.props(ringStyles.ringLayer, ringStyles.ringMirror)}>
            {half}
          </div>
        </div>
      </div>
    </div>
  )
}

export type { RingWave }

export { IndeterminateRing }
