import { describe, expect, it } from "vitest"

import {
  digestIdOf,
  readReply,
  replyAddress,
} from "../agent/lib/channels/digest"

import {
  approvalOf,
  changeOf,
  codeOf,
  mediaOf,
  sourcesOf,
  summaryOf,
} from "../agent/lib/channels/contract"
import {
  mediaComment,
  plain,
  quoteBlock,
  summaryComment,
} from "../agent/lib/channels/github-markdown"
import {
  approvalDetails,
  changeMessage,
  codeBar,
  escape,
  sourcesBlock,
} from "../agent/lib/channels/slack-blocks"
import { channelLocale, wordsFor } from "../agent/lib/channels/words"

const en = wordsFor("en")

describe("what tools hand a channel", () => {
  it("reads sources from every call, numbered, each once, https links only", () => {
    expect(
      sourcesOf([
        { sources: [{ n: 2, title: "Handbook", where: "Notion" }] },
        null,
        {
          sources: [
            { n: 1, title: "Policy", where: "Drive", url: "https://x.test/p" },
            { title: "Policy", where: "Drive", url: "https://x.test/p" },
            { title: "Bad", where: "Web", url: "javascript:alert(1)" },
            { title: "", where: "nowhere" },
          ],
        },
      ])
    ).toEqual([
      { n: 1, title: "Policy", where: "Drive", url: "https://x.test/p" },
      { n: 2, title: "Handbook", where: "Notion" },
      { n: 3, title: "Bad", where: "Web" },
    ])
  })
  it("reads an approval only when it says what, and who may approve", () => {
    expect(
      approvalOf({ approval: { title: "Refund", details: [] } })
    ).toBeNull()
    expect(
      approvalOf({
        approval: {
          title: "Refund",
          approvers: "the leads",
          details: [{ label: "Amount", value: "9 EUR" }, { label: 3 }],
          expiresAt: "not a date",
        },
      })
    ).toEqual({
      title: "Refund",
      approvers: "the leads",
      details: [{ label: "Amount", value: "9 EUR" }],
    })
  })
  it("reads a code context and a change, and refuses half of one", () => {
    expect(
      codeOf({
        code: { repo: "a/b", branch: "x", files: 2, status: "working" },
      })
    ).toEqual({
      repo: "a/b",
      branch: "x",
      files: 2,
      behind: 0,
      status: "working",
    })
    expect(
      codeOf({ code: { repo: "a/b", branch: "x", files: 2, status: "green" } })
    ).toBeNull()
    expect(
      changeOf({ change: { file: "a.ts", added: 1, removed: 0, lines: [] } })
    ).toBeNull()
  })
})

describe("what Eve posts in Slack", () => {
  it("escapes what a person or a tool wrote", () => {
    expect(escape("<@U1> & <!channel>")).toBe(
      "&lt;@U1&gt; &amp; &lt;!channel&gt;"
    )
    const block = sourcesBlock(
      [{ n: 1, title: "A|B <x>", where: "<!here>", url: "https://x.test/a|b" }],
      en
    )
    expect(JSON.stringify(block)).toContain(
      "<https://x.test/a%7Cb|A¦B &lt;x&gt;> · &lt;!here&gt;"
    )
  })
  it("puts the approval's facts, who may approve and Open in Eve in its details", () => {
    const message = approvalDetails(
      {
        title: "Refund",
        approvers: "the leads",
        details: [{ label: "Amount", value: "9 EUR" }],
        expiresAt: "2026-12-19T16:00:00.000Z",
      },
      wordsFor("it"),
      "https://eve.test/s/abc"
    )
    const text = JSON.stringify(message)
    expect(text).toContain("Possono approvare solo the leads.")
    expect(text).toContain("<!date^1797696000^")
    expect(text).toContain('"url":"https://eve.test/s/abc"')
    expect(text).not.toContain("eve_input:")
    expect(
      JSON.stringify(
        approvalDetails({ title: "R", approvers: "x", details: [] }, en, null)
      )
    ).not.toContain("actions")
  })
  it("draws the code bar and a diff with Open pull request as the main action", () => {
    expect(
      JSON.stringify(
        codeBar(
          { repo: "a/b", branch: "x", files: 1, behind: 0, status: "failing" },
          en
        )
      )
    ).toContain("*a/b* · `x` · 1 file changed · Tests fail")
    const message = changeMessage(
      {
        file: "a.ts",
        added: 1,
        removed: 1,
        lines: [
          { kind: "removed", text: "old ```" },
          { kind: "added", text: "new" },
        ],
      },
      en
    )
    const text = JSON.stringify(message)
    expect(text).toContain("```diff\\n- old ʼʼʼ\\n+ new\\n```")
    expect(text).toContain('"style":"primary"')
    expect(text).toContain("Open pull request")
  })
  it("speaks Italian to an Italian profile, English to anyone else", () => {
    expect(channelLocale("it-IT")).toBe("it")
    expect(channelLocale("it")).toBe("it")
    expect(channelLocale("ita")).toBe("en")
    expect(channelLocale(undefined)).toBe("en")
  })
})

describe("what Eve comments on GitHub", () => {
  it("keeps a tool's words from becoming markup or mentions", () => {
    expect(plain("<b>@team</b> | x\nnext")).toBe(
      "&lt;b&gt;@\u200bteam&lt;/b&gt; \\| x next"
    )
  })
  it("always states the risk and how it was checked", () => {
    const summary = summaryOf({
      summary: { points: ["One", 3], risk: "medium", checked: "Ran tests" },
    })
    expect(summary).toEqual({
      points: ["One"],
      risk: "medium",
      checked: "Ran tests",
    })
    expect(summaryComment(summary!)).toBe(
      "**Summary of this pull request**\n\n- One\n\n**Risk: medium** · Ran tests"
    )
    expect(
      summaryOf({ summary: { points: ["One"], risk: "none", checked: "x" } })
    ).toBeNull()
  })
  it("fences quoted code longer than any backticks in it", () => {
    const block = quoteBlock({
      file: "a.md",
      startLine: 3,
      lines: ["```js", "x"],
    })
    expect(block).toBe("`a.md` lines 3–4\n\n````\n```js\nx\n````")
  })
  it("shows before and after only from https pictures", () => {
    expect(
      mediaOf({
        media: {
          viewport: "1440",
          before: "http://x/a.png",
          after: "https://x/b.png",
        },
      })
    ).toBeNull()
    expect(
      mediaComment(
        mediaOf({
          media: {
            viewport: "1440",
            before: "https://x/a.png",
            after: "https://x/b.png",
          },
        })!
      )
    ).toContain("| ![Before](https://x/a.png) | ![After](https://x/b.png) |")
  })
})

describe("replies to the Monday email (I3)", () => {
  it("reads the commands above the quoted email, each number once", () => {
    expect(
      readReply(
        "Approve 1 and decline #3, approve 3 too\n\nOn Mon, Eve wrote:\n> approve 2"
      )
    ).toEqual({
      commands: [
        { n: 1, answer: "approve" },
        { n: 3, answer: "deny" },
      ],
      locale: "en",
    })
    expect(readReply("approva 2\n> rifiuta 1")).toEqual({
      commands: [{ n: 2, answer: "approve" }],
      locale: "it",
    })
    expect(readReply("Thanks, I'll look later").commands).toEqual([])
    expect(readReply("approve 12345").commands).toEqual([])
  })

  it("puts the email's id in the reply address and reads only ours back", () => {
    const address = replyAddress("eve@mail.example", "d_abcdefghijklmnopqrstuv")
    expect(address).toBe("eve+d_abcdefghijklmnopqrstuv@mail.example")
    expect(digestIdOf(`Eve <${address}>`)).toBe("d_abcdefghijklmnopqrstuv")
    expect(digestIdOf("eve+x@mail.example")).toBeNull()
    expect(digestIdOf("eve@mail.example")).toBeNull()
  })
})
