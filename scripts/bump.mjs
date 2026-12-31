/*
 * Bumps one package of this bucket to the latest full release of its repository, or to the tag given as the second
 * argument: `skribly-agent` (the SHA-256 of the portable x64 build from the release's SHA256SUMS.txt) or `agent-skills`
 * (the SHA-256 of the source archive of the tag, counted here). It only rewrites version, url, hash and the folder
 * inside the archive. Prints "unchanged" or the new version; with --hash it changes nothing and prints the SHA-256 of
 * the file as it is, so the workflow can publish exactly the file that passed the trial. Usage:
 * node scripts/bump.mjs <skribly-agent|agent-skills> [v1.2.3|--hash]. Zero dependencies, Node 20 or later. GITHUB_TOKEN
 * is used for the GitHub API when set.
 */
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const agent = { 'user-agent': 'skribly-scoop-bucket' }

async function download(url) {
  const response = await fetch(url, { headers: agent })
  if (!response.ok) throw new Error(`cannot read ${url}: ${response.status}`)
  return Buffer.from(await response.arrayBuffer())
}

export function hashOf(sums, name) {
  const line = sums.split('\n').find((row) => row.trim().split(/\s+/)[1] === name)
  const hash = line?.trim().split(/\s+/)[0] ?? ''
  if (!/^[0-9a-f]{64}$/.test(hash)) throw new Error(`SHA256SUMS.txt has no SHA-256 for ${name}`)
  return hash
}

const json = (manifest) => `${JSON.stringify(manifest, null, 4)}\n`

export const packages = {
  'skribly-agent': {
    file: 'bucket/skribly-agent.json',
    repo: 'skribly/agent',
    async write(before, version, tag) {
      const name = `Skribly-Portable-${version}-x64.exe`
      const release = `https://github.com/skribly/agent/releases/download/${tag}`
      const hash = hashOf(String(await download(`${release}/SHA256SUMS.txt`)), name)
      const manifest = JSON.parse(before)
      manifest.version = version
      Object.assign(manifest.architecture['64bit'], { url: `${release}/${name}#/Skribly-Agent.exe`, hash })
      return json(manifest)
    }
  },
  'agent-skills': {
    file: 'bucket/agent-skills.json',
    repo: 'skribly/agent-skills',
    async write(before, version, tag) {
      const url = `https://github.com/skribly/agent-skills/archive/refs/tags/${tag}.zip`
      const hash = sha256(await download(url))
      return json({ ...JSON.parse(before), version, url, hash, extract_dir: `agent-skills-${version}` })
    }
  }
}

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex')

function choose(name) {
  if (Object.hasOwn(packages, name ?? '')) return packages[name]
  throw new Error(`usage: node scripts/bump.mjs <${Object.keys(packages).join('|')}> [v1.2.3|--hash]`)
}

const fileOf = ({ file }) => new URL(`../${file}`, import.meta.url)

export async function bump(name, tag) {
  const chosen = choose(name)
  const headers = { ...agent, accept: 'application/vnd.github+json' }
  if (process.env.GITHUB_TOKEN) headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`
  const api = `https://api.github.com/repos/${chosen.repo}/releases/${tag ? `tags/${tag}` : 'latest'}`
  const release = await (await fetch(api, { headers })).json()
  if (!release.tag_name || release.draft || release.prerelease) throw new Error(`no full release at ${api}`)
  if (!/^v\d+\.\d+\.\d+$/.test(release.tag_name)) throw new Error(`unexpected tag ${release.tag_name}`)
  const version = release.tag_name.slice(1)
  const file = fileOf(chosen)
  const before = readFileSync(file, 'utf8')
  const after = await chosen.write(before, version, release.tag_name)
  if (after === before) return 'unchanged'
  writeFileSync(file, after)
  return version
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [name, tag] = process.argv.slice(2)
  const result = tag === '--hash' ? sha256(readFileSync(fileOf(choose(name)))) : await bump(name, tag || undefined)
  process.stdout.write(`${result}\n`)
}
