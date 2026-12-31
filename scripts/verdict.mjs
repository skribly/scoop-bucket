/*
 * Says how the trial of a package ended. The trial job may fail without a red run, because GitHub sometimes has no
 * Windows runner to give: such a job ends as cancelled after a quarter of an hour, with no runner and no step. That is a
 * warning here, and the next run tries again; nothing was published. A trial that really started and did not pass ends
 * this script with an error. Usage: node scripts/verdict.mjs <package>, with GITHUB_REPOSITORY, GITHUB_RUN_ID,
 * GITHUB_RUN_ATTEMPT and GITHUB_TOKEN from the workflow. Zero dependencies, Node 20 or later.
 */
import { pathToFileURL } from 'node:url'

export function verdict(jobs, name) {
  const job = jobs.find((one) => one.name.endsWith('trial') && one.name.includes(name))
  if (!job) return { ok: false, text: `the run has no trial of ${name}` }
  if (job.conclusion === 'success') return { ok: true, text: `${name}: installed, checked and uninstalled` }
  if (job.conclusion !== 'skipped' && !job.runner_id && job.steps.length === 0)
    return { ok: true, warning: true, text: `${name}: GitHub gave no runner, nothing was published, the next run tries again` }
  return { ok: false, text: `${name}: the trial ended as ${job.conclusion}, nothing was published` }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { GITHUB_REPOSITORY, GITHUB_RUN_ID, GITHUB_RUN_ATTEMPT, GITHUB_TOKEN } = process.env
  const url = `https://api.github.com/repos/${GITHUB_REPOSITORY}/actions/runs/${GITHUB_RUN_ID}/attempts/${GITHUB_RUN_ATTEMPT}/jobs?per_page=100`
  const response = await fetch(url, {
    headers: { accept: 'application/vnd.github+json', authorization: `Bearer ${GITHUB_TOKEN}`, 'user-agent': 'skribly-trial' }
  })
  if (!response.ok) throw new Error(`cannot read the jobs of this run: ${response.status}`)
  const { ok, warning, text } = verdict((await response.json()).jobs, process.argv[2] ?? '')
  process.stdout.write(ok && !warning ? `${text}\n` : `::${ok ? 'warning' : 'error'}::${text}\n`)
  process.exitCode = ok ? 0 : 1
}
