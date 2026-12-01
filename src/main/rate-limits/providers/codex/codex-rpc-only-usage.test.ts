import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it, vi } from 'vitest'
import { fetchCodexRateLimits } from './codex-fetcher'

const { httpFetch } = vi.hoisted(() => ({ httpFetch: vi.fn() }))
vi.mock('../../../network/http-client', () => ({ getMainHttpClient: () => ({ fetch: httpFetch }) }))
vi.mock('../../../worker-thread-child-process/worker-thread-child-process', () => ({
  spawnProcessOnWorkerThread: () => {
    throw new Error('App server failed to start')
  }
}))

it('keeps Codex credentials out of Orca HTTP requests when the app server fails', async () => {
  const home = await mkdtemp(join(tmpdir(), 'codex-rpc-only-'))
  try {
    await writeFile(
      join(home, 'auth.json'),
      JSON.stringify({ tokens: { access_token: 'test-access-token', account_id: 'test-account' } })
    )
    const result = await fetchCodexRateLimits({ codexHomePath: home })
    expect(result.status).toBe('error')
    expect(result.error).toBe('RPC failed')
    expect(httpFetch).not.toHaveBeenCalled()
  } finally {
    await rm(home, { recursive: true, force: true })
  }
})
