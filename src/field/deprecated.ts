import type { FieldVariant } from '.'

import { warnDeprecated } from '../deprecation'

/**
 * Says once, in development, that a field was handed one of the two props
 * Kanso's field drops. Every field drawn through the chrome takes both, so
 * each calls this with what it was given.
 *
 * `floatingLabel`: Kanso's label sits above the box in every state, so it
 * neither floats nor needs telling not to.
 *
 * `variant`: Kanso has one field, a bordered box, which both values draw.
 */
function warnFieldDeprecations(
  component: string,
  floatingLabel: boolean | undefined,
  // oxlint-disable-next-line typescript/no-deprecated -- the deprecated prop and the warning about it name the deprecated type
  variant: FieldVariant | undefined,
) {
  if (floatingLabel !== undefined) {
    warnDeprecated(
      component,
      'floatingLabel',
      "Kanso's label sits above the field in every state; leave the prop out",
    )
  }
  if (variant !== undefined) {
    warnDeprecated(
      component,
      'variant',
      'Kanso has one field, a bordered box, which every variant is drawn as; leave the prop out',
    )
  }
}

export { warnFieldDeprecations }
