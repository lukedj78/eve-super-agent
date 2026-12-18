import { describe, expect, it } from "vitest"

import { repoName } from "../src/factory.ts"

describe("repoName", () => {
  it("reads owner/name from a name or a GitHub address", () => {
    expect(repoName("acme/web")).toBe("acme/web")
    expect(repoName(" https://github.com/acme/billing.git ")).toBe(
      "acme/billing"
    )
    expect(repoName("github.com/acme/docs/")).toBe("acme/docs")
    expect(repoName("https://www.github.com/acme/docs/")).toBe("acme/docs")
  })
  it("refuses anything else", () => {
    expect(repoName("acme")).toBeNull()
    expect(repoName("acme/web/issues")).toBeNull()
    expect(repoName("-acme/web")).toBeNull()
    expect(repoName("")).toBeNull()
  })
})
