import { readFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const envExample = readFileSync(resolve(projectRoot, '.env.example'), 'utf8')
const childEnv = { ...process.env }

for (const match of envExample.matchAll(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=/gm)) {
  childEnv[match[1]] = ''
}

if (process.platform === 'win32') {
  const nodeOptions = childEnv.NODE_OPTIONS?.trim() ?? ''
  if (!nodeOptions.split(/\s+/).includes('--use-system-ca')) {
    childEnv.NODE_OPTIONS = [nodeOptions, '--use-system-ca'].filter(Boolean).join(' ')
  }
}

const nextCli = resolve(projectRoot, 'node_modules', 'next', 'dist', 'bin', 'next')
const child = spawn(process.execPath, [nextCli, 'build'], {
  cwd: projectRoot,
  env: childEnv,
  stdio: 'inherit',
})

child.on('error', (error) => {
  console.error('Unable to start Next.js build:', error)
  process.exitCode = 1
})

child.on('close', (code) => {
  process.exit(code ?? 1)
})
