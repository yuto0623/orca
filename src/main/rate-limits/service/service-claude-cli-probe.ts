import type { RuntimeTargetUsageProvider } from '../../../shared/agent-usage/rate-limits/rate-limit-types'
import { RateLimitServiceInactiveAccounts } from './service-inactive-accounts'

export abstract class RateLimitServiceClaudeCliProbe extends RateLimitServiceInactiveAccounts {
  // Company fork: without the OAuth endpoint, only an explicit refresh of a shown Claude meter spends one minimal CLI turn.
  protected async probeClaudeCliUsageOnRequest(
    displayedAccounts: readonly RuntimeTargetUsageProvider[],
    options: { userInitiated?: boolean } | undefined
  ): Promise<void> {
    if (
      !options?.userInitiated ||
      !displayedAccounts.includes('claude') ||
      this.isClaudeOAuthUsageEnabled()
    ) {
      return
    }
    const target = this.claudeFetchTarget
    const generation = this.claudeFetchGeneration
    const preparation = await this.claudeAuthPreparationResolver?.(target)
    if (preparation?.runtime === 'wsl' || preparation?.usageError) {
      return
    }
    this.rememberClaudeAuthSnapshot(preparation, generation, target)
    const configDir = this.lastClaudeAuthSnapshot?.configDir
    if (configDir === undefined) {
      return
    }
    const { probeClaudeCliUsage } = await import('../providers/claude/claude-cli-usage-probe')
    const event = await probeClaudeCliUsage({
      authPreparation: preparation,
      configDir,
      networkProxySettings: this.networkProxySettingsResolver?.(),
      signal: this.claudeUsageFetchSignal(new AbortController().signal)
    }).catch(() => null)
    if (event && generation === this.claudeFetchGeneration) {
      this.ingestLiveClaudeRateLimits(event)
    }
  }
}
