import { mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { ClaudeStatusLineRateLimits } from '../../../../shared/agent-usage/rate-limits/claude-statusline-rate-limits'
import type { NetworkProxySettings } from '../../../../shared/network/network-proxy'
import { buildConfiguredProxyEnv } from '../../../../shared/network/network-proxy'
import type { ClaudeRuntimeAuthPreparation } from '../../../claude-accounts/runtime-auth/runtime-auth-types'
import { applyClaudeEnvPatch } from '../../../claude-accounts/runtime-auth/environment'
import { resolveClaudeCommandAsync } from '../../../codex-cli/command'
import { withCliRuntimeOnPathAsync } from '../../../../shared/shell/command-resolution/node-cli-command-async-resolution'
import { terminateCodexProbeChild } from '../../../codex-cli/codex-probe-termination'
import { spawnProcessOnWorkerThread } from '../../../worker-thread-child-process/worker-thread-child-process'

const PROBE_TIMEOUT_MS = 60_000

// Smallest model and context: no tools, MCP, skills, or user settings (whose hooks would report to Orca).
const CLAUDE_CLI_USAGE_PROBE_ARGS = [
  '-p',
  '--model',
  'haiku',
  '--output-format',
  'stream-json',
  '--verbose',
  '--max-turns',
  '1',
  '--tools',
  '',
  '--no-session-persistence',
  '--system-prompt',
  'Reply with a single character.',
  '--strict-mcp-config',
  '--mcp-config',
  '{"mcpServers":{}}',
  '--disable-slash-commands',
  '--setting-sources',
  'project'
]

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function statusLineWindow(raw: unknown) {
  if (!isRecord(raw) || typeof raw.utilization !== 'number' || !Number.isFinite(raw.utilization)) {
    return null
  }
  return {
    // rate_limit_event reports a 0–1 fraction; statusLine windows use percent.
    used_percentage: raw.utilization * 100,
    resets_at: typeof raw.resetsAt === 'number' ? raw.resetsAt : undefined
  }
}

/** Windows from one stream-json `rate_limit_event` line; null for any other line. */
export function readClaudeRateLimitEventLine(
  line: string
): Pick<ClaudeStatusLineRateLimits, 'fiveHour' | 'sevenDay'> | null {
  let frame: unknown
  try {
    frame = JSON.parse(line)
  } catch {
    return null
  }
  if (!isRecord(frame) || frame.type !== 'rate_limit_event' || !isRecord(frame.rate_limit_info)) {
    return null
  }
  const windows = frame.rate_limit_info.unifiedWindows
  if (!isRecord(windows)) {
    return null
  }
  const fiveHour = statusLineWindow(windows.five_hour)
  const sevenDay = statusLineWindow(windows.seven_day)
  return fiveHour || sevenDay ? { fiveHour, sevenDay } : null
}

/** One minimal headless Claude Code turn on the user's subscription login; null when no windows arrive. */
export async function probeClaudeCliUsage(options: {
  authPreparation: ClaudeRuntimeAuthPreparation | undefined
  configDir: string | null
  networkProxySettings?: NetworkProxySettings
  signal: AbortSignal
}): Promise<ClaudeStatusLineRateLimits | null> {
  const command = await resolveClaudeCommandAsync()
  // Auth env vars would bill API usage instead of reading subscription windows.
  const env = applyClaudeEnvPatch(
    { ...process.env, ...buildConfiguredProxyEnv(options.networkProxySettings) },
    options.authPreparation?.envPatch ?? {},
    { stripAuthEnv: true }
  )
  // An empty folder outside any project, so no project settings or CLAUDE.md load.
  const cwd = join(tmpdir(), 'orca-claude-usage-probe')
  await mkdir(cwd, { recursive: true })
  const child = spawnProcessOnWorkerThread({
    program: command,
    args: CLAUDE_CLI_USAGE_PROBE_ARGS,
    cwd,
    env: await withCliRuntimeOnPathAsync(command, env)
  })
  return new Promise((resolve) => {
    let buffer = ''
    let settled = false
    const finish = (result: ClaudeStatusLineRateLimits | null): void => {
      if (settled) {
        return
      }
      settled = true
      clearTimeout(timer)
      options.signal.removeEventListener('abort', onAbort)
      child.stdout.off('data', onData)
      void terminateCodexProbeChild(child)
      resolve(result)
    }
    const onData = (chunk: Buffer): void => {
      buffer += chunk.toString('utf8')
      let newline = buffer.indexOf('\n')
      while (newline !== -1) {
        const windows = readClaudeRateLimitEventLine(buffer.slice(0, newline))
        buffer = buffer.slice(newline + 1)
        if (windows) {
          finish({ configDir: options.configDir, ...windows })
          return
        }
        newline = buffer.indexOf('\n')
      }
    }
    const onAbort = (): void => finish(null)
    const timer = setTimeout(() => finish(null), PROBE_TIMEOUT_MS)
    options.signal.addEventListener('abort', onAbort, { once: true })
    child.stdout.on('data', onData)
    child.on('error', () => finish(null))
    child.once('close', () => finish(null))
    child.stdin.on('error', () => {})
    child.stdin.write('.')
    child.stdin.end()
  })
}
