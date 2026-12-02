import type { Session } from 'electron'
import type { NetworkProxySettings } from '../../shared/network/network-proxy'
import { assertCompanyAllowedUrl } from '../../shared/network/company-blocked-hosts'

/** Desktop uses Chromium session/proxy state and user agent; headless hosts use Node/environment defaults.
 * Callers must consume or cancel response bodies: unread undici bodies can crash the process. */

export type MainHttpClient = {
  fetch(url: string, init?: RequestInit): Promise<Response>
  /** Desktop only: route one request through `proxy` instead of the app-wide proxy policy. */
  fetchThroughProxy?(
    proxy: NetworkProxySettings,
    url: string,
    init?: RequestInit
  ): Promise<Response>
  proxySession(): Session | null
  partitionSession?(partition: string): Session
}

const nodeHttpClient: MainHttpClient = {
  fetch: (url, init) => globalThis.fetch(url, init),
  proxySession: () => null
}

function withCompanyBlockedHosts(client: MainHttpClient): MainHttpClient {
  const { fetchThroughProxy } = client
  return {
    ...client,
    fetch: async (url, init) => {
      assertCompanyAllowedUrl(url)
      return client.fetch(url, init)
    },
    ...(fetchThroughProxy
      ? {
          fetchThroughProxy: async (proxy, url, init) => {
            assertCompanyAllowedUrl(url)
            return fetchThroughProxy.call(client, proxy, url, init)
          }
        }
      : {})
  }
}

let current: MainHttpClient = withCompanyBlockedHosts(nodeHttpClient)

export function setMainHttpClient(client: MainHttpClient | null): void {
  current = withCompanyBlockedHosts(client ?? nodeHttpClient)
}

export function getMainHttpClient(): MainHttpClient {
  return current
}

export function requirePartitionSession(partition: string, providerLabel: string): Session {
  const client = getMainHttpClient()
  if (!client.partitionSession) {
    throw new Error(
      `${providerLabel} usage from a session cookie needs the Orca desktop app and is not available on this server`
    )
  }
  return client.partitionSession(partition)
}
