/*
 * packages.test.mjs: the bump writes only the version and the hashes and refuses what it does not know; the verdict
 * tells a trial that never got a runner from one that failed. The jobs are those of real runs of December 2026.
 */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { afterEach, test } from 'node:test'
import { bump, hashOf, packages } from '../scripts/bump.mjs'
import { verdict } from '../scripts/verdict.mjs'

const real = globalThis.fetch
afterEach(() => {
  globalThis.fetch = real
})

const read = (name) => readFileSync(new URL(`../${packages[name].file}`, import.meta.url), 'utf8')
const linesThatDiffer = (a, b) => {
  const [before, after] = [a.split('\n'), b.split('\n')]
  assert.equal(before.length, after.length)
  return after.filter((line, index) => line !== before[index])
}

test('a new version of the app changes its version, address and hash', async () => {
  const hash = 'a'.repeat(64)
  const release = 'https://github.com/skribly/agent/releases/download/v9.8.7'
  globalThis.fetch = async (url) => {
    assert.equal(url, `${release}/SHA256SUMS.txt`)
    return new Response(`${hash}  Skribly-Portable-9.8.7-x64.exe\n`)
  }
  const before = read('skribly-agent')
  const after = await packages['skribly-agent'].write(before, '9.8.7', 'v9.8.7')
  assert.deepEqual(linesThatDiffer(before, after), [
    '    "version": "9.8.7",',
    `            "url": "${release}/Skribly-Portable-9.8.7-x64.exe#/Skribly-Agent.exe",`,
    `            "hash": "${hash}"`
  ])
})

test('a new version of the skills changes its version, address, hash and folder', async () => {
  globalThis.fetch = async () => new Response('archive')
  const before = read('agent-skills')
  const after = await packages['agent-skills'].write(before, '9.8.7', 'v9.8.7')
  assert.deepEqual(linesThatDiffer(before, after), [
    '    "version": "9.8.7",',
    '    "url": "https://github.com/skribly/agent-skills/archive/refs/tags/v9.8.7.zip",',
    `    "hash": "${createHash('sha256').update('archive').digest('hex')}",`,
    '    "extract_dir": "agent-skills-9.8.7",'
  ])
})

test('a hash that is missing or cut stops the bump', () => {
  assert.throws(() => hashOf('abc  other.zip\n', 'wanted.zip'), /no SHA-256/)
  assert.throws(() => hashOf('abc123  wanted.zip\n', 'wanted.zip'), /no SHA-256/)
})

test('an unknown package, a prerelease and a strange tag are refused before anything is written', async () => {
  await assert.rejects(bump('constructor'), /usage/)
  await assert.rejects(bump(undefined), /usage/)
  for (const release of [{ tag_name: 'v2.0.0', prerelease: true }, { tag_name: 'nightly' }, { message: 'Not Found' }]) {
    globalThis.fetch = async () => Response.json(release)
    await assert.rejects(bump('skribly-agent'), /no full release|unexpected tag/)
  }
})

test('a trial without a runner is a warning, a trial that failed is an error', () => {
  const job = (conclusion, runner_id, steps) => ({ name: 'agent-skills / trial', conclusion, runner_id, steps: Array(steps).fill({}) })
  assert.deepEqual(verdict([job('success', 7, 6)], 'agent-skills').ok, true)
  const waiting = verdict([job('cancelled', 0, 0)], 'agent-skills')
  assert.equal(waiting.ok && waiting.warning, true)
  assert.equal(verdict([job('failure', 1000002888, 5)], 'agent-skills').ok, false)
  assert.equal(verdict([job('cancelled', 1000002888, 5)], 'agent-skills').ok, false)
  assert.equal(verdict([job('skipped', 0, 0)], 'agent-skills').ok, false)
  assert.equal(verdict([job('success', 7, 6)], 'skribly-agent').ok, false)
})
