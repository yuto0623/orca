// The owner's Composio project key, encrypted in ~/.orca on the host that runs the bots.
import { createEncryptedApiKeyFileStore } from '../credentials/encrypted-api-key-file-store'
import { ALLOW_BOT_EXTERNAL_TOOLS } from '../../shared/settings/company-build-policy'

const store = createEncryptedApiKeyFileStore({
  fileName: 'composio-api-key.enc',
  envelopePrefix: 'orca-composio-api-key:v1:',
  providerLabel: 'Composio',
  logScope: 'composio'
})

// Company builds read every host as keyless, so no Composio call can start.
export const hasComposioKey: typeof store.has = ALLOW_BOT_EXTERNAL_TOOLS
  ? store.has
  : async () => false
export const saveComposioKey: typeof store.save = ALLOW_BOT_EXTERNAL_TOOLS
  ? store.save
  : async () => {
      throw new Error('Composio is disabled in this build.')
    }
export const clearComposioKey = store.clear
/** For orcad's migration, which seals a key a headless server saved in plaintext. */
export const composioKeyEnvelopeFile = store.envelopeFile

/** The key, or null when none is saved; throws when it's saved but can't be decrypted. */
export const readComposioKey: typeof store.read = ALLOW_BOT_EXTERNAL_TOOLS
  ? store.read
  : async () => null
