import type { CalendarDate } from '@internationalized/date'
import type { RefObject } from 'react'

import { useEffect, useLayoutEffect, useRef } from 'react'
import { useLocale } from 'react-aria'

import { motionDurationMs, motionEasing } from '../tokens/values'

// How far a month's weeks start from where they come to rest, Material
// Design's shared axis distance, which react-native-kanso-ui's calendar
// slides its weeks by too.
const SLIDE_DISTANCE = 30

/**
 * Read when the month changes rather than once at mount, so a reader who
 * changes the setting is answered by the next change.
 */
function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Slides a month's weeks in from the side the new month comes from as the
 * month changes, 30px over the medium duration on the emphasized decelerate
 * curve, fading in as they come: Material Design's shared axis transition
 * for an incoming page, and the move react-native-kanso-ui's calendar makes.
 * The side follows the writing direction, so a later month arrives from the
 * end. A month the calendar opens on, or comes back to from a month or year
 * list, is drawn where it is.
 *
 * It moves the weeks by `transform` and `opacity` alone, through the Web
 * Animations API, so the compositor runs it and the dates never leave their
 * cells: React Aria's focus, which follows the focused date into the new
 * month, and the heading it announces the month by are untouched, and a key
 * pressed during the slide moves focus as it does at rest, starting the
 * slide again from the next month. Under reduced motion the month changes at
 * once.
 *
 * `start` is the first day of the month the grid draws. Returns the ref for
 * the grid's body, which holds its weeks.
 */
function useMonthSlide(
  start: CalendarDate | undefined,
): RefObject<HTMLTableSectionElement | null> {
  const body = useRef<HTMLTableSectionElement>(null)
  const shown = useRef(start)
  const slide = useRef<Animation | null>(null)
  const { direction } = useLocale()

  useLayoutEffect(() => {
    const previous = shown.current
    shown.current = start
    const weeks = body.current
    if (start === undefined || previous === undefined || weeks === null) {
      return
    }
    const travel = start.compare(previous)
    if (travel === 0 || prefersReducedMotion()) {
      return
    }

    const side = (travel > 0 ? 1 : -1) * (direction === 'rtl' ? -1 : 1)
    slide.current?.cancel()
    slide.current = weeks.animate(
      [
        { opacity: 0, transform: `translateX(${side * SLIDE_DISTANCE}px)` },
        { opacity: 1, transform: 'none' },
      ],
      {
        duration: motionDurationMs.medium2,
        easing: motionEasing.emphasizedDecelerate,
      },
    )
  }, [direction, start])

  // A grid that unmounts mid-slide, as it does when a month or year list
  // opens or a picker closes, takes its slide with it rather than leaving it
  // on the timeline holding the detached weeks.
  useEffect(() => () => slide.current?.cancel(), [])

  return body
}

export { SLIDE_DISTANCE, useMonthSlide }
