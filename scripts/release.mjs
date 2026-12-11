// npm run release patch|minor|major: versions, commits and tags the Unreleased changes. Never pushes.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'

const FILES = ['package.json', 'package-lock.json', 'CHANGELOG.md']
const UNRELEASED = /^## Unreleased[ \t]*$/m

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim()
const npm = (...args) => execFileSync('npm', args, { stdio: 'inherit' })

function fail(message) {
  console.error(`release: ${message}`)
  process.exit(1)
}

const bump = process.argv[2]
if (!['patch', 'minor', 'major'].includes(bump)) fail('usage: npm run release patch|minor|major')

const branch = git('branch', '--show-current')
if (branch !== 'preview') fail(`release from preview, not ${branch || 'a detached HEAD'}`)
if (git('status', '--porcelain', '--untracked-files=no')) fail('commit or stash your changes first')
try {
  git('merge-base', '--is-ancestor', 'master', 'HEAD')
} catch {
  fail('master has commits that preview lacks: merge master into preview first')
}

const changelog = readFileSync('CHANGELOG.md', 'utf8')
const unreleased = changelog.split(UNRELEASED)[1]?.split(/^## /m)[0] ?? ''
if (!/^- /m.test(unreleased)) fail('nothing under "## Unreleased" in CHANGELOG.md')

const current = JSON.parse(readFileSync('package.json', 'utf8')).version
const parts = current.split('.').map(Number)
const at = ['major', 'minor', 'patch'].indexOf(bump)
const version = parts.map((n, i) => (i < at ? n : i === at ? n + 1 : 0)).join('.')
const tag = `v${version}`
if (git('tag', '--list', tag)) fail(`tag ${tag} already exists`)

try {
  npm('version', version, '--no-git-tag-version')
  const today = new Date().toLocaleDateString('sv')
  writeFileSync('CHANGELOG.md', changelog.replace(UNRELEASED, `## ${version} (${today})`))
  npm('run', 'build')
} catch {
  git('checkout', '--', ...FILES)
  fail('failed, version and changelog put back')
}

git('add', ...FILES)
git('commit', '-m', `chore(release): ${tag}`)
git('tag', '-a', tag, '-m', tag)

console.log(`
Released ${current} -> ${version} (committed and tagged, nothing pushed). To publish:
  git push origin preview
  git switch master && git merge --ff-only preview
  git push --follow-tags origin master
  git switch preview`)
