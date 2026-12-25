// What a React Aria disclosure panel needs once its block size transitions,
// shared by Disclosure and Timeline's fold. Handed to the panel as a callback
// ref, and stable because it lives at module scope.
//
// **A cancelled transition still settles the panel.** React Aria waits for
// the `finished` promise of every animation on the panel before it ends the
// move: `hidden="until-found"` once closed, `--disclosure-panel-height: auto`
// once open. A transition cancelled rather than finished — an ancestor going
// `display: none` partway, as a tab, a pane or a breakpoint can do — rejects
// that promise, which React Aria swallows, so the panel would stay closed
// without the attribute or open at a height measured once. `transitioncancel`
// on the panel itself does what React Aria would have done. A reversal also
// cancels the transition it replaces, and leaves the new one running, which
// is how the listener tells the two apart.
//
// **A closing panel takes no focus.** React Aria marks it `aria-hidden` as
// the close starts, while its content stays laid out until the transition
// ends. `inert` covers that stretch alone, and comes off as soon as the
// attribute lands, since an inert subtree is not searchable and
// `hidden="until-found"` is there to keep it searchable. Focus already inside
// the panel leaves it as the close starts, as it did when the panel was
// hidden at once.
//
// **It removes only the `inert` it set.** A call site can make the panel
// inert itself, so the panels the helper made inert are remembered, and
// only those are released.
const madeInert = new WeakSet<HTMLElement>()

function release(panel: HTMLElement) {
  if (madeInert.delete(panel)) {
    panel.inert = false
  }
}

function settle(panel: HTMLElement) {
  const isClosing =
    panel.getAttribute('aria-hidden') === 'true' &&
    !panel.hasAttribute('hidden')
  if (!isClosing) {
    release(panel)
  } else if (!panel.inert) {
    panel.inert = true
    madeInert.add(panel)
  }
}

function settleDisclosurePanel(panel: HTMLElement | null) {
  if (panel === null) {
    return undefined
  }

  const onCancel = (event: TransitionEvent) => {
    if (event.target !== panel || panel.getAnimations().length > 0) {
      return
    }
    if (panel.getAttribute('aria-hidden') === 'true') {
      panel.setAttribute('hidden', 'until-found')
    } else {
      panel.style.setProperty('--disclosure-panel-height', 'auto')
    }
  }
  const observer = new MutationObserver(() => {
    settle(panel)
  })

  settle(panel)
  panel.addEventListener('transitioncancel', onCancel)
  observer.observe(panel, {
    attributeFilter: ['aria-hidden', 'hidden'],
    attributes: true,
  })

  return () => {
    panel.removeEventListener('transitioncancel', onCancel)
    observer.disconnect()
    release(panel)
  }
}

export { settleDisclosurePanel }
