/**
 * Runs `then` once the CSS transitions that a change just started inside `root` (its pseudo-elements included) have
 * ended, and at most `cap` ms later. With nothing moving there (reduced motion, no anchor positioning, no change) it
 * runs on the next frame.
 *
 * For a control that animates its own choice before the choice re-renders the page: a radio's dot sliding to the
 * theme picked, before the theme switches with transitions turned off (next-themes' `disableTransitionOnChange`) or
 * before the locale changes and the layout mounts again. Either would cut the slide short.
 */
export function afterTransitions(root: Element | null, then: () => void, cap = 600) {
  // Two frames: the first lets React commit the new value, the second sees the transitions that commit started.
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      const running = root
        ? root.getAnimations({ subtree: true }).filter((animation) => animation instanceof CSSTransition)
        : []
      if (running.length === 0) {
        then()
        return
      }
      let done = false
      const finish = () => {
        if (done) return
        done = true
        then()
      }
      void Promise.allSettled(running.map((animation) => animation.finished)).then(finish)
      setTimeout(finish, cap)
    }),
  )
}
