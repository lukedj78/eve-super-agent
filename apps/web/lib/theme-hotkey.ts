type HotkeyEvent = Pick<
  KeyboardEvent,
  "key" | "defaultPrevented" | "repeat" | "metaKey" | "ctrlKey" | "altKey"
>

/**
 * True when the event is a bare "d" press. `key` can be undefined on synthetic
 * keydown events (browser autofill, some extensions), so it is guarded.
 */
function isThemeHotkey(event: HotkeyEvent) {
  if (event.defaultPrevented || event.repeat) {
    return false
  }

  if (event.metaKey || event.ctrlKey || event.altKey) {
    return false
  }

  return typeof event.key === "string" && event.key.toLowerCase() === "d"
}

export { isThemeHotkey }
