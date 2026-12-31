# Skribly Scoop bucket

[Scoop](https://scoop.sh/) manifests of two packages:

- [Skribly Agent](https://agent.skribly.pl/), a desktop IDE built around AI coding agents
  (source: [skribly/agent](https://github.com/skribly/agent), MIT);
- [agent-skills](https://skills.skribly.pl/), portable skills for AI coding agents with one installer
  (source: [skribly/agent-skills](https://github.com/skribly/agent-skills), MIT). It needs Node 20 or newer: yours, or
  `scoop install nodejs-lts`.

```powershell
scoop bucket add skribly https://github.com/skribly/scoop-bucket
scoop install skribly/skribly-agent
scoop install skribly/agent-skills
```

`agent-skills install --target all` puts the skills where your agents look for them. After
`scoop update agent-skills`, `agent-skills sync` refreshes the ones they already have.

The package of Skribly Agent is the portable x64 build for your user, with no administrator rights, and adds
**Skribly Agent** to the Start menu (Scoop Apps). The portable build does not update itself;
`scoop update skribly-agent` does. It unpacks itself when it starts, so the first window takes a few seconds longer than
the installed version.

## Why Skribly Agent opens without a warning

Skribly Agent is a free open-source project and is not signed with a code-signing certificate (that costs money). A
browser download is marked with the Mark of the Web, and SmartScreen then shows "Windows protected your PC". Scoop
downloads the file itself, checks its SHA-256 from the release's `SHA256SUMS.txt`, and adds no Mark of the Web, so
SmartScreen does not stop it. The bucket's workflow checks that on every run.

On Windows on Arm the x64 build runs under emulation. The native arm64 installer is on
[agent.skribly.pl](https://agent.skribly.pl/download/), or run `irm https://agent.skribly.pl/install.ps1 | iex`.

## How the packages stay current

`.github/workflows/bump.yml` looks for a new release of both packages every 6 hours, and by hand
(`gh workflow run bump.yml -R skribly/scoop-bucket -f package=agent-skills`). `package.yml` does the work for one
package, and nothing reaches people before it was tried:

1. **look**: `node scripts/bump.mjs <package>` reads the latest full release. The hash of the app comes from its
   `SHA256SUMS.txt`, the hash of agent-skills is counted from the archive of the tag.
2. **trial**: only when there is a new version, once a week and by hand. A Windows job writes the new version in its own
   checkout and runs `scripts/trial.ps1`: install with a fresh Scoop, check (no Mark of the Web and the Start menu entry
   for the app, the right version and a working list for agent-skills), uninstall.
3. **publish**: writes the same version on `main`, and only when the file is byte for byte the one that passed.
4. **verdict**: red when the trial failed. When GitHub had no Windows runner to give, it is a warning and the next run
   tries again.

The scripts have tests without a network: `node --test`.

macOS: [skribly/homebrew-tap](https://github.com/skribly/homebrew-tap).
