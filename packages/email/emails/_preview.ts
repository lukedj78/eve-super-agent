import { accessCodeProps } from "../src/props.ts"

/** `email dev` previews: the real Italian copy with a sample recipient. */
export function previewProps(code: string) {
  const { subject: _subject, ...props } = accessCodeProps("it", { email: "maya@example.com", name: "Maya" }, code)
  return props
}
