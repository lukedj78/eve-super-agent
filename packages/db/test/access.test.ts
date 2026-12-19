import { describe, expect, it } from "vitest"

import {
  accessLevelOf,
  answersOn,
  DEFAULT_CHANNEL_ACCESS,
  DEFAULT_ROLE_ACCESS,
  type AccessPolicy,
} from "../src/access.ts"

const base: AccessPolicy = {
  roles: { ...DEFAULT_ROLE_ACCESS },
  channels: {
    slack: DEFAULT_CHANNEL_ACCESS,
    discord: DEFAULT_CHANNEL_ACCESS,
    email: DEFAULT_CHANNEL_ACCESS,
    texts: DEFAULT_CHANNEL_ACCESS,
    github: DEFAULT_CHANNEL_ACCESS,
    linear: DEFAULT_CHANNEL_ACCESS,
  },
  people: {},
}

describe("accessLevelOf", () => {
  it("lets an owner approve whatever the policy says", () => {
    const policy = { ...base, roles: { ...base.roles, admin: "none" as const } }
    expect(accessLevelOf(policy, { userId: "u1", role: "owner" })).toBe(
      "approve"
    )
  })
  it("puts a person listed by name over their role", () => {
    const policy = { ...base, people: { u2: "ask" as const } }
    expect(accessLevelOf(policy, { userId: "u2", role: "member" })).toBe("ask")
    expect(accessLevelOf(policy, { userId: "u3", role: "member" })).toBe(
      "approve"
    )
  })
  it("gives someone without an account the level for everyone else", () => {
    expect(accessLevelOf(base, { userId: null, role: null })).toBe("none")
  })
})

describe("answersOn", () => {
  it("answers members on a channel by default, and nobody else", () => {
    expect(answersOn(base, "slack", { userId: "u1", role: "member" })).toEqual({
      answer: true,
      level: "approve",
    })
    const guests = { ...base, roles: { ...base.roles, guest: "ask" as const } }
    expect(
      answersOn(guests, "slack", { userId: null, role: null }).answer
    ).toBe(false)
  })
  it("stays silent on a channel that answers nobody, and for someone at none", () => {
    const quiet = {
      ...base,
      channels: { ...base.channels, slack: "nobody" as const },
    }
    expect(
      answersOn(quiet, "slack", { userId: "u1", role: "admin" }).answer
    ).toBe(false)
    const off = { ...base, people: { u4: "none" as const } }
    expect(answersOn(off, null, { userId: "u4", role: "member" }).answer).toBe(
      false
    )
  })
})
