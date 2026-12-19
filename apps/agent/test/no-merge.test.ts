import { describe, expect, it } from "vitest"

import {
  isMergeCommand,
  isMergeMutation,
  isMergeRequest,
} from "../agent/lib/no-merge"

describe("no merge (C-4)", () => {
  it("refuses GitHub requests that merge, and lets the rest through", () => {
    expect(isMergeRequest("PUT", "/repos/acme/web/pulls/483/merge")).toBe(true)
    expect(
      isMergeRequest(
        "PUT",
        "https://api.github.com/repos/acme/web/pulls/483/merge/"
      )
    ).toBe(true)
    expect(isMergeRequest("POST", "/repos/acme/web/merges")).toBe(true)
    expect(
      isMergeRequest("PUT", "/repos/acme/web/pulls/9/ccr/auto_merge")
    ).toBe(true)
    expect(isMergeRequest("POST", "/repos/acme/web/merge-upstream")).toBe(true)
    // Reading whether it was merged, and opening a draft, are fine.
    expect(isMergeRequest("GET", "/repos/acme/web/pulls/483/merge")).toBe(false)
    expect(isMergeRequest("POST", "/repos/acme/web/pulls")).toBe(false)
    expect(isMergeRequest("PATCH", "/repos/acme/web/pulls/483")).toBe(false)
    expect(
      isMergeMutation("mutation { mergePullRequest(input: {}) { x } }")
    ).toBe(true)
    expect(isMergeMutation("query { repository { name } }")).toBe(false)
  })

  it("refuses sandbox commands that merge or push to the default branch", () => {
    for (const command of [
      "gh pr merge 483 --squash",
      "npm test && gh pr merge --auto",
      "git push origin main",
      "git push origin HEAD:main",
      "git push origin eve/fix:refs/heads/master",
      "git push --force origin +HEAD:production",
      "git -C repo push origin release",
      "git push --all",
      "gh api -X PUT repos/acme/web/pulls/483/merge",
    ])
      expect(isMergeCommand(command, "release"), command).toBe(true)
    for (const command of [
      "git push -u origin eve/round-prices",
      "git merge origin/main",
      "git log --oneline main",
      "gh pr view 483",
      "gh api repos/acme/web/pulls/483/merge",
      "npm test",
    ])
      expect(isMergeCommand(command), command).toBe(false)
  })
})
