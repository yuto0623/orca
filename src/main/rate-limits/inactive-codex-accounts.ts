import type { CodexManagedAccount } from '../../shared/agent-accounts/managed-account-types'
import type { GlobalSettings } from '../../shared/settings/global-settings-types'
import { normalizeCodexRuntimeSelection } from '../codex-accounts/account-management/runtime-selection'
import {
  inactiveCodexHomeUnlessStopped,
  type ResolvedCodexManagedHome
} from './inactive-codex-home'
import type { InactiveCodexAccountInfo } from './service/service-types'

/** Preview saved logins without letting app-server refresh an unselected system login. */
export function resolveInactiveCodexAccounts(
  settings: Pick<
    GlobalSettings,
    'codexManagedAccounts' | 'activeCodexManagedAccountId' | 'activeCodexManagedAccountIdsByRuntime'
  >,
  resolveManagedHome: (account: CodexManagedAccount) => ResolvedCodexManagedHome
): InactiveCodexAccountInfo[] {
  const selection = normalizeCodexRuntimeSelection(settings)
  const activeIds = new Set([selection.host, ...Object.values(selection.wsl)].filter(Boolean))
  return settings.codexManagedAccounts
    .filter((account) => !activeIds.has(account.id))
    .map((account) => ({
      id: account.id,
      ...(account.managedHomeRuntime === 'wsl'
        ? account.wslDistro
          ? {
              readingAccount: {
                accountId: account.id,
                runtime: 'wsl' as const,
                wslDistro: account.wslDistro
              }
            }
          : {}
        : {
            readingAccount: { accountId: account.id, runtime: 'host' as const, wslDistro: null }
          }),
      resolveHome: () => inactiveCodexHomeUnlessStopped(resolveManagedHome(account))
    }))
}
