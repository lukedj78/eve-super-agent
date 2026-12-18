/**
 * The sentence of a `data-agent-confirm` step, from the question a dialog already asks the person: the confirmation
 * shows it followed by ". Allow it?", so its own closing question mark or full stop goes.
 */
export function confirmText(sentence: string): string {
  return sentence
    .trim()
    .replace(/[\s?.!。？！]+$/u, "")
    .slice(0, 200)
}
