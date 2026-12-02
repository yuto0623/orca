import { expect, it } from 'vitest'
import { getOrcaCloudAuthConfig } from '../orca-profiles/cloud-auth/profile-cloud-auth-config'
import { createEnvProxiedWebSocket } from '../../shared/network/websocket/env-proxy-websocket-agent'
import { getMainHttpClient, setMainHttpClient } from './http-client'

const BLOCKED = [
  'https://login.onorca.dev/v1/desktop/auth/session',
  'https://connector.orca.dev/v1/hello',
  'https://CONNECTOR.onorca.dev./v1/hello',
  'https://share.onorca.dev/v1/bot-packages',
  'https://backend.composio.dev/api/v3.1/tool_router'
]

it('never configures Orca Cloud sign-in, even for packaged builds with overrides', () => {
  const env = { ORCA_CLOUD_API_URL: 'https://login.onorca.dev', ORCA_CLOUD_CLIENT_ID: 'x' }
  expect(getOrcaCloudAuthConfig(env, true).configured).toBe(false)
  expect(getOrcaCloudAuthConfig(env, false).configured).toBe(false)
})

it('refuses company-blocked hosts on every transport before any request is sent', async () => {
  const sent: string[] = []
  setMainHttpClient({
    fetch: async (url) => {
      sent.push(url)
      return new Response(null, { status: 204 })
    },
    proxySession: () => null
  })
  try {
    for (const url of BLOCKED) {
      await expect(getMainHttpClient().fetch(url)).rejects.toThrow('blocked in this build')
      expect(() => createEnvProxiedWebSocket(url.replace('https:', 'wss:'))).toThrow(
        'blocked in this build'
      )
    }
    expect(sent).toEqual([])
    await getMainHttpClient().fetch('https://api.anthropic.com/v1/messages')
    expect(sent).toEqual(['https://api.anthropic.com/v1/messages'])
  } finally {
    setMainHttpClient(null)
  }
})
