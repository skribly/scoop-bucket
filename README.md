# Skribly Scoop bucket

[Scoop](https://scoop.sh/) manifest for [Skribly Agent](https://agent.skribly.pl/), a desktop IDE built around AI
coding agents (source: [skribly/agent](https://github.com/skribly/agent), MIT).

```powershell
scoop bucket add skribly https://github.com/skribly/scoop-bucket
scoop install skribly/skribly-agent
```

It installs the portable x64 build for your user, with no administrator rights, and adds **Skribly Agent** to the
Start menu (Scoop Apps). The portable build does not update itself; `scoop update skribly-agent` does. It unpacks
itself when it starts, so the first window takes a few seconds longer than the installed version.

## Why this opens without a warning

Skribly Agent is a free open-source project and is not signed with a code-signing certificate (that costs money). A
browser download is marked with the Mark of the Web, and SmartScreen then shows "Windows protected your PC". Scoop
downloads the file itself, checks its SHA-256 from the release's `SHA256SUMS.txt`, and adds no Mark of the Web, so
SmartScreen does not stop it. The bucket's workflow checks that on every run.

On Windows on Arm the x64 build runs under emulation. The native arm64 installer is on
[agent.skribly.pl](https://agent.skribly.pl/download/), or run `irm https://agent.skribly.pl/install.ps1 | iex`.

## How the manifest stays current

`.github/workflows/bump.yml` runs every 6 hours and by hand (`gh workflow run bump.yml -R skribly/scoop-bucket`):
`node scripts/bump.mjs` reads the latest full release of `skribly/agent`, takes the SHA-256 of
`Skribly-Portable-<version>-x64.exe` from `SHA256SUMS.txt`, commits the new version, and a Windows job installs it
with Scoop, checks that the file carries no Mark of the Web, and uninstalls it.

macOS: [skribly/homebrew-tap](https://github.com/skribly/homebrew-tap).
