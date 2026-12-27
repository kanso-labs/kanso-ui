import type { ReactNode } from 'react'

import * as stylex from '@stylexjs/stylex'
import { useLayoutEffect, useRef } from 'react'

import type { ButtonLabels } from './context'
import type { DrawnSize } from './size'

import { labelStyles, leadSizes, textSizes } from './styles'

// The icon and the label of a button that gives up the label while the app bar
// it sits in is collapsed — `collapsesLabel` in Button. The label is never
// taken out: it is clipped to nothing and clear, and stays the text the button
// is named by.

type CollapsingLabelProps = {
  /** The label. */
  children: ReactNode
  icon: ReactNode
  /** The size's own type size for the icon, which the icon is drawn at. */
  iconSize: stylex.StyleXStyles
  labels: ButtonLabels
  size: DrawnSize
}

function CollapsingLabel({
  children,
  icon,
  iconSize,
  labels: { isCollapsed, isMeasured, moves, register },
  size,
}: CollapsingLabelProps) {
  const boxRef = useRef<HTMLSpanElement>(null)
  const leadRef = useRef<HTMLSpanElement>(null)
  const textRef = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    const box = boxRef.current
    const lead = leadRef.current
    const text = textRef.current
    if (box === null || lead === null || text === null) {
      return undefined
    }
    return register({ box, lead, text })
  }, [register])

  return (
    <>
      <span
        {...stylex.props(
          labelStyles.lead,
          iconSize,
          leadSizes[size],
          isCollapsed && labelStyles.leadCollapsed,
          !moves && labelStyles.still,
        )}
        ref={leadRef}
      >
        {icon}
      </span>
      <span
        {...stylex.props(
          labelStyles.box,
          isMeasured && labelStyles.boxMeasured,
          isCollapsed && labelStyles.boxCollapsed,
          !moves && labelStyles.still,
        )}
        ref={boxRef}
      >
        <span
          {...stylex.props(
            labelStyles.text,
            textSizes[size],
            isMeasured && labelStyles.textMeasured,
          )}
          ref={textRef}
        >
          {children}
        </span>
      </span>
    </>
  )
}

export { CollapsingLabel }
