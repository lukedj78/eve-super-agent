import { expect, test, type Page } from "@playwright/test"

/**
 * Every board, in every state, at both widths (the two projects of playwright.config.ts): the page lines up with every
 * other page (DESIGN.md, Barra superiore e testata di pagina). Inside the page column, each block of the page (the
 * head and every block of the body) runs from the column's left edge to its right edge, the title starts on the left
 * edge, and a way back above the title has its arrow on that same edge. A conversation, a call or a channel mock
 * draws its own centred column and is not a page: it has no page column, and nothing here applies to it.
 *
 * The boards answer outside production (components/boards/enabled.ts): `next start` runs here with NODE_ENV=test.
 */
type Misfit = { board: string; what: string }

/** Boards measured at once, each in its own tab: the server renders while another tab measures. */
const TABS = 4

test("every page lines up with the others", async ({ page, context }) => {
  test.setTimeout(10 * 60_000)
  await page.goto("/en/boards")
  const boards = await page
    .locator('a[href*="/boards/"]')
    .evaluateAll((links) => [
      ...new Set(links.map((link) => link.getAttribute("href") ?? "")),
    ])
  expect(boards.length).toBeGreaterThan(100)

  const misfits: Misfit[] = []
  const queue = [...boards]
  const measure = async (tab: Page) => {
    for (let board = queue.shift(); board; board = queue.shift()) {
      await tab.goto(board)
      await tab.evaluate(() => document.fonts.ready)
      // A box still scaling in (an Alert's entrance) is measured smaller than it ends up. An entrance lasts well
      // under a second; past 5s whatever still runs is a loop, and the page is measured as it stands.
      await tab
        .waitForFunction(
          () =>
            document
              .getAnimations()
              .every(
                (a) =>
                  a.playState !== "running" ||
                  a.effect?.getComputedTiming().endTime === Infinity
              ),
          undefined,
          { timeout: 5_000 }
        )
        .catch(() => undefined)
      const found = await tab.evaluate(() => {
        const column = document.querySelector<HTMLElement>(
          "[data-slot=app-page-scroll] > div"
        )
        if (!column) return []
        const style = getComputedStyle(column)
        const box = column.getBoundingClientRect()
        const left = box.left + parseFloat(style.paddingLeft)
        const right = box.right - parseFloat(style.paddingRight)
        // 2px: a hairline drawn outside a box (an Alert's halo) is not a misalignment.
        const off = (a: number, b: number) => Math.abs(a - b) > 2
        const name = (element: Element) =>
          `<${element.tagName.toLowerCase()} class="${String(element.getAttribute("class") ?? "").slice(0, 60)}">`
        const shown = (element: Element) => {
          const rect = element.getBoundingClientRect()
          const { position, visibility, display } = getComputedStyle(element)
          return (
            rect.width > 0 &&
            rect.height > 0 &&
            visibility !== "hidden" &&
            display !== "contents" &&
            position !== "fixed" &&
            position !== "absolute" &&
            !element.closest("[role=dialog], [role=alertdialog]")
          )
        }
        const misfits: string[] = []
        const screen = column.querySelector("[data-slot=screen-page]")
        const blocks = [...(screen ?? column).children].filter(
          (block) =>
            shown(block) && !block.matches("[data-slot=page-header-back]")
        )
        for (const block of blocks) {
          const rect = block.getBoundingClientRect()
          if (off(rect.left, left) || off(rect.right, right))
            misfits.push(
              `${name(block)} runs ${Math.round(rect.left - left)}px to ${Math.round(rect.right - left)}px, the column ${Math.round(right - left)}px`
            )
        }
        const title = column.querySelector("h1")
        if (title && off(title.getBoundingClientRect().left, left))
          misfits.push(
            `the title starts ${Math.round(title.getBoundingClientRect().left - left)}px in`
          )
        const back = column.querySelector("[data-slot=page-header-back] svg")
        if (back && off(back.getBoundingClientRect().left, left))
          misfits.push(
            `the way back's arrow starts ${Math.round(back.getBoundingClientRect().left - left)}px in`
          )
        return misfits
      })
      misfits.push(...found.map((what) => ({ board, what })))
    }
  }
  const tabs = [
    page,
    ...(await Promise.all(
      Array.from({ length: TABS - 1 }, () => context.newPage())
    )),
  ]
  await Promise.all(tabs.map(measure))
  misfits.sort((a, b) => boards.indexOf(a.board) - boards.indexOf(b.board))
  expect(misfits).toEqual([])
})
