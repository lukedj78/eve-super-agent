// node --test scripts/check-secrets.test.mjs: the key-leak check finds each shape it is for, and lets prose through.
import assert from "node:assert/strict"
import { test } from "node:test"

import { envExampleValues, findSecrets } from "./check-secrets.mjs"

// Fake keys, assembled here so no line of this file looks like one.
const fake = (prefix, length, alphabet = "aB3dE5gH7jK9mN1pQ") =>
  prefix + alphabet.repeat(Math.ceil(length / alphabet.length)).slice(0, length)

test("finds the keys this product handles", () => {
  const lines = [
    `ANTHROPIC_API_KEY=${fake("sk-" + "ant-api03-", 60)}`,
    `const key = "${fake("vck" + "_", 40)}"`,
    `token: ${fake("gh" + "p_", 36)}`,
    `${fake("xox" + "b-", 40)}`,
    `-----BEGIN ${"PRIVATE"} KEY-----`,
    `MEM0_API_KEY=${fake("m" + "0-", 40)}`,
  ]
  const found = findSecrets(lines.join("\n"))
  assert.deepEqual(
    found.map((f) => f.line),
    [1, 2, 3, 4, 5, 6]
  )
})

test("lets names, prose and placeholders through", () => {
  assert.deepEqual(
    findSecrets(
      [
        "ANTHROPIC_API_KEY=",
        "Set the sk-ant- key on the server, never here.",
        "DATABASE_URL=postgres://postgres:postgres@127.0.0.1:5433/postgres",
      ].join("\n")
    ),
    []
  )
})

test(".env.example sets no value", () => {
  assert.deepEqual(envExampleValues("# A comment\nNAME=\n\nOTHER="), [])
  assert.deepEqual(
    envExampleValues("NAME=\nOTHER=value").map((v) => v.line),
    [2]
  )
})
