import { ALLOW_BOT_EXTERNAL_TOOLS, ALLOW_ORCA_CLOUD } from '../settings/company-build-policy'

// Last-line refusal for company builds, so a call path upstream adds later still cannot reach these.
const ORCA_CLOUD_HOSTS = [
  'login.onorca.dev',
  'connector.orca.dev',
  'connector.onorca.dev',
  'share.onorca.dev'
]
const BOT_EXTERNAL_TOOL_HOSTS = ['backend.composio.dev']

export const COMPANY_BLOCKED_HOSTS: ReadonlySet<string> = new Set([
  ...(ALLOW_ORCA_CLOUD ? [] : ORCA_CLOUD_HOSTS),
  ...(ALLOW_BOT_EXTERNAL_TOOLS ? [] : BOT_EXTERNAL_TOOL_HOSTS)
])

export class CompanyBlockedHostError extends Error {
  constructor(readonly host: string) {
    super(`${host} is blocked in this build.`)
    this.name = 'CompanyBlockedHostError'
  }
}

function hostOf(target: string | URL | Request): string | null {
  const raw = typeof target === 'string' ? target : target instanceof URL ? target.href : target.url
  try {
    return new URL(raw).hostname.toLowerCase().replace(/\.$/, '')
  } catch {
    return null
  }
}

export function isCompanyBlockedUrl(target: string | URL | Request): boolean {
  const host = hostOf(target)
  return host !== null && COMPANY_BLOCKED_HOSTS.has(host)
}

export function assertCompanyAllowedUrl(target: string | URL | Request): void {
  if (isCompanyBlockedUrl(target)) {
    throw new CompanyBlockedHostError(hostOf(target) ?? '')
  }
}

let installed = false

/** Wraps Node's global fetch once per process; direct `fetch` callers bypass Orca's HTTP client. */
export function installCompanyGlobalFetchGuard(): void {
  if (installed || COMPANY_BLOCKED_HOSTS.size === 0) {
    return
  }
  installed = true
  const send = globalThis.fetch.bind(globalThis)
  globalThis.fetch = Object.assign(
    async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
      assertCompanyAllowedUrl(input)
      return send(input, init)
    },
    globalThis.fetch
  )
}
