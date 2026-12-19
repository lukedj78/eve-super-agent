import { describe, expect, it } from "vitest"

import {
  EMAIL_LOCALES,
  emailMessages,
  emailPreviews,
  renderAccessCodeEmail,
  renderCustomerCodeEmail,
  renderWorkspaceInviteEmail,
} from "../src/index.ts"

describe("every template", () => {
  for (const locale of EMAIL_LOCALES) {
    it(`renders subject, HTML and text in ${locale}, with no remote images`, async () => {
      const previews = await emailPreviews(locale)
      expect(previews.map((p) => p.id)).toEqual([
        "code",
        "customer-code",
        "welcome",
        "invite",
        "digest",
      ])
      for (const { message } of previews) {
        expect(message.subject.trim()).not.toBe("")
        expect(message.html).toContain(`lang="${locale}"`)
        expect(message.html).not.toMatch(/<img/)
        // Tailwind inlined every class into style="": only the phone media queries stay as classes.
        expect(
          message.html
            .match(/class="[^"]*"/g)
            ?.every((c) => /^class="(max-sm_[\w-]+ ?)+"$/.test(c)) ?? true
        ).toBe(true)
        expect(message.text).toContain("maya@example.com")
      }
    })
  }

  it("has the same message keys in Italian and English", () => {
    const keys = (node: unknown, prefix = ""): string[] =>
      node && typeof node === "object"
        ? Object.entries(node).flatMap(([k, v]) => keys(v, `${prefix}${k}.`))
        : [prefix.slice(0, -1)]
    expect(keys(emailMessages.it).sort()).toEqual(keys(emailMessages.en).sort())
  })
})

describe("renderAccessCodeEmail", () => {
  it("puts the code in the subject, the email and the text, in the recipient's language", async () => {
    const m = await renderAccessCodeEmail(
      "it",
      { email: "a@b.it", name: "Maya" },
      "123456"
    )
    expect(m.to).toBe("a@b.it")
    expect(m.subject).toBe("123456 è il tuo codice per Eve")
    expect(m.text.startsWith("Ciao Maya,\n")).toBe(true)
    expect(m.text).toContain("\n123456\n")
    expect(m.html).toContain("123456")
  })

  it("has no link or button: the code is typed on the page that asked for it", async () => {
    const m = await renderAccessCodeEmail(
      "en",
      { email: "a@b.it", name: null },
      "123456"
    )
    expect(m.subject).toBe("123456 is your Eve code")
    expect(m.html).not.toMatch(/<a\s/)
    expect(m.text.startsWith("Hi,\n")).toBe(true)
  })
})

describe("renderCustomerCodeEmail", () => {
  it("names the business, carries the code and no link (I9)", async () => {
    const m = await renderCustomerCodeEmail(
      "en",
      { email: "lena@example.com", name: null },
      "290417",
      "Northwind Goods"
    )
    expect(m.to).toBe("lena@example.com")
    expect(m.subject).toBe("290417 is your code for Northwind Goods")
    expect(m.text).toContain("\n290417\n")
    expect(m.text).toContain("your chat with Northwind Goods")
    expect(m.html).not.toMatch(/<a\s/)
  })

  it("speaks the customer's language", async () => {
    const m = await renderCustomerCodeEmail(
      "it",
      { email: "lena@example.com", name: "Lena" },
      "290417",
      "Northwind Goods"
    )
    expect(m.subject).toBe("290417 è il tuo codice per Northwind Goods")
    expect(m.text.startsWith("Ciao Lena,\n")).toBe(true)
  })
})

describe("renderWorkspaceInviteEmail", () => {
  it("names the workspace and the inviter and carries the accept link", async () => {
    const url = "https://eve.example.com/en/invite/abc"
    const m = await renderWorkspaceInviteEmail(
      "en",
      { email: "a@b.it" },
      { workspace: "Acme", inviter: "Maya", url, days: 7 }
    )
    expect(m.subject).toBe("You are invited to Acme on Eve")
    expect(m.text).toContain(`\n${url}\n`)
    expect(m.html).toContain(`href="${url}"`)
  })
})
