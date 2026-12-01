import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { ALLOW_DESKTOP_PAIRING } from '../../../../shared/settings/company-build-policy'
import { OrcaRuntimeService } from '../../orca-runtime'
import { readRuntimeMetadata } from './runtime-metadata'
import { OrcaRuntimeRpcServer } from './runtime-rpc'
import { sendRequest } from './runtime-rpc-test-harness'

it('serves authenticated local CLI requests without publishing a network endpoint', async () => {
  const userDataPath = await mkdtemp(join(tmpdir(), 'orca-local-access-'))
  const server = new OrcaRuntimeRpcServer({
    runtime: new OrcaRuntimeService(),
    userDataPath,
    enableWebSocket: ALLOW_DESKTOP_PAIRING,
    wsPort: 0
  })
  try {
    await server.start()
    const metadata = readRuntimeMetadata(userDataPath)
    const transport = metadata?.transports[0]
    if (!metadata || !transport) {
      throw new Error('Local CLI transport was not published')
    }
    expect(metadata.transports.map(({ kind }) => kind)).toEqual([
      process.platform === 'win32' ? 'named-pipe' : 'unix'
    ])
    expect(
      await sendRequest(transport.endpoint, {
        id: 'status',
        authToken: metadata.authToken,
        method: 'status.get'
      })
    ).toMatchObject({ id: 'status', ok: true })
    expect(server.createPairingOffer({ scope: 'runtime' })).toMatchObject({ available: false })
  } finally {
    await server.stop()
    await rm(userDataPath, { recursive: true, force: true })
  }
})
