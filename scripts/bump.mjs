/*
 * Bumps bucket/skribly-agent.json to the latest full release of skribly/agent (or the tag given as the first
 * argument): reads the release through the public GitHub API, takes the SHA-256 of the portable x64 build from the
 * release's SHA256SUMS.txt and rewrites version, url and hash. Prints "unchanged" or the new version.
 * Usage: node scripts/bump.mjs [v1.2.3]. Zero dependencies, Node 20 or later. GITHUB_TOKEN is used when set.
 */
import { readFileSync, writeFileSync } from 'node:fs'

const repo = 'skribly/agent'
const file = new URL('../bucket/skribly-agent.json', import.meta.url)
const headers = { accept: 'application/vnd.github+json', 'user-agent': 'skribly-scoop-bucket' }
if (process.env.GITHUB_TOKEN) headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`

const tag = process.argv[2]
const api = `https://api.github.com/repos/${repo}/releases/${tag ? `tags/${tag}` : 'latest'}`
const release = await (await fetch(api, { headers })).json()
if (!release.tag_name || release.draft || release.prerelease) throw new Error(`no full release at ${api}`)
const version = release.tag_name.replace(/^v/, '')
if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`unexpected tag ${release.tag_name}`)

const name = `Skribly-Portable-${version}-x64.exe`
const sumsUrl = `https://github.com/${repo}/releases/download/${release.tag_name}/SHA256SUMS.txt`
const response = await fetch(sumsUrl, { headers: { 'user-agent': headers['user-agent'] } })
if (!response.ok) throw new Error(`cannot read ${sumsUrl}: ${response.status}`)
const line = (await response.text()).split('\n').find((row) => row.trim().split(/\s+/)[1] === name)
const hash = line?.trim().split(/\s+/)[0] ?? ''
if (!/^[0-9a-f]{64}$/.test(hash)) throw new Error(`SHA256SUMS.txt has no SHA-256 for ${name}`)

const before = readFileSync(file, 'utf8')
const manifest = JSON.parse(before)
manifest.version = version
manifest.architecture['64bit'].url =
  `https://github.com/${repo}/releases/download/${release.tag_name}/${name}#/Skribly-Agent.exe`
manifest.architecture['64bit'].hash = hash
const after = `${JSON.stringify(manifest, null, 4)}\n`
if (after === before) {
  process.stdout.write('unchanged\n')
} else {
  writeFileSync(file, after)
  process.stdout.write(`${version}\n`)
}
