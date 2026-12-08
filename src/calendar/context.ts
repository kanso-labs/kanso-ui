import { createContext } from 'react'

/**
 * How far the month grid a date is drawn in sits from the first month the
 * calendar shows, as React Aria's grid takes its `offset`. A cell reads it to
 * tell its own month's dates from the neighbouring months' copies in the
 * first and last weeks, which React Aria's own cell reads from a context it
 * keeps to itself. Apart from `index.tsx`, which exports components alone.
 */
const GridOffsetContext = createContext<{ months: number }>({ months: 0 })

export { GridOffsetContext }
