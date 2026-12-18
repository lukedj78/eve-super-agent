// The words of the screens (components/screens/<area>), one file per area and locale in messages/screens, read under
// the "Screens" key: `useTranslations("Screens.E1")`. One file per area keeps the threads that build them apart.
export const SCREEN_AREAS = [
  "common",
  "work",
  "workruns",
  "chat",
  "voice",
  "browser",
  "memory",
  "knowledge",
  "settings",
  "admin",
  "channels",
  "support",
] as const

export async function screenMessages(locale: string) {
  const parts = await Promise.all(
    SCREEN_AREAS.map(
      async (area) =>
        (await import(`../messages/screens/${area}.${locale}.json`)).default as Record<string, unknown>,
    ),
  )
  return Object.assign({}, ...parts) as Record<string, unknown>
}
