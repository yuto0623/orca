import type { BrowserWindow } from 'electron'
import type {
  LinuxPackageInstallInstructions,
  UpdateCheckOptions,
  UpdateStatus
} from '../../shared/updater/update-status-types'
import type {
  RemoteServerUpdateInstallResult,
  RemoteServerUpdaterSnapshot,
  RemoteServerUpdateSupport
} from '../../shared/remote-runtime/host-catalog/remote-server-update'
import type { ReleaseBuild, ReleaseChannel } from '../../shared/updater/release-channel'
import type { ReleaseBuildListOptions } from './releases/updater-release-build-cache'
import { UpdaterSetup, type UpdaterSetupOptions } from './lifecycle/updater-setup'
import type { UpdateInstallMode } from './lifecycle/updater-state'
import { setDesktopReportUpdateStatus } from '../orca-profiles/cloud-auth/desktop-client-report'
import { registerUpdaterService } from './updater-service-slot'
import { ENABLE_DESKTOP_UPDATER } from '../../shared/settings/company-build-policy'

const updater = new UpdaterSetup()
setDesktopReportUpdateStatus(() => updater.getUpdateStatus())
registerUpdaterService({
  getUpdateStatus: () => updater.getUpdateStatus(),
  isQuittingForUpdate: () => updater.isQuittingForUpdate(),
  isNativeUpdateInstallUnderWay: () => updater.isNativeUpdateInstallUnderWay(),
  applyTeamPolicyBeforeQuit: () => updater.applyTeamPolicyBeforeQuit(),
  applyAutomaticUpdatesSetting: (enabled) => {
    if (ENABLE_DESKTOP_UPDATER && enabled === true) {
      updater.applyAutomaticUpdatesSetting()
    }
  }
})

export function resolveUpdateInstallMode(isServeMode: boolean): UpdateInstallMode {
  return updater.resolveUpdateInstallMode(isServeMode)
}

export function getUpdateStatus(): UpdateStatus {
  return updater.getUpdateStatus()
}

export function getRemoteServerUpdateSupport(): RemoteServerUpdateSupport {
  return updater.getRemoteServerUpdateSupport()
}

export function getRemoteServerUpdaterSnapshot(runtimeId: string): RemoteServerUpdaterSnapshot {
  return updater.getRemoteServerUpdaterSnapshot(runtimeId)
}

export function checkForRemoteServerUpdate(
  runtimeId: string,
  options?: UpdateCheckOptions
): RemoteServerUpdaterSnapshot {
  return updater.checkForRemoteServerUpdate(runtimeId, options)
}

export function downloadRemoteServerUpdate(runtimeId: string): RemoteServerUpdaterSnapshot {
  return updater.downloadRemoteServerUpdate(runtimeId)
}

export function installRemoteServerUpdate(runtimeId: string): RemoteServerUpdateInstallResult {
  return updater.installRemoteServerUpdate(runtimeId)
}

export function checkForUpdates(): void {
  if (ENABLE_DESKTOP_UPDATER) {
    updater.checkForUpdates()
  }
}

export function checkForUpdatesFromMenu(options?: UpdateCheckOptions): void {
  if (ENABLE_DESKTOP_UPDATER) {
    updater.checkForUpdatesFromMenu(options)
  }
}

export function applyAutomaticUpdatesSetting(enabled: boolean | undefined): void {
  if (ENABLE_DESKTOP_UPDATER && enabled === true) {
    updater.applyAutomaticUpdatesSetting()
  }
}

export function downloadUpdate(): void {
  if (ENABLE_DESKTOP_UPDATER) {
    updater.downloadUpdate()
  }
}

export function quitAndInstall(): void {
  if (ENABLE_DESKTOP_UPDATER) {
    updater.quitAndInstall('manual')
  }
}

export function snoozeRequiredUpdate(): Promise<void> {
  return updater.snoozeRequiredUpdate()
}

export function isQuittingForUpdate(): boolean {
  return updater.isQuittingForUpdate()
}

export function isNativeUpdateInstallUnderWay(): boolean {
  return updater.isNativeUpdateInstallUnderWay()
}

export function applyTeamPolicyBeforeQuit(): void {
  updater.applyTeamPolicyBeforeQuit()
}

export async function getLinuxPackageInstallInstructions(): Promise<LinuxPackageInstallInstructions> {
  return updater.getLinuxPackageInstallInstructions()
}

export async function showLinuxPackage(): Promise<void> {
  return updater.showLinuxPackage()
}

export async function listAvailableReleaseBuilds(
  channel: ReleaseChannel,
  options?: ReleaseBuildListOptions
): Promise<ReleaseBuild[]> {
  return ENABLE_DESKTOP_UPDATER ? updater.listAvailableReleaseBuilds(channel, options) : []
}

export function dismissNudge(): void {
  updater.dismissNudge()
}

export function dismissAvailableUpdate(): void {
  updater.dismissAvailableUpdate()
}

export function setupAutoUpdater(
  mainWindow: BrowserWindow | null,
  opts?: UpdaterSetupOptions
): void {
  if (ENABLE_DESKTOP_UPDATER) {
    updater.setupAutoUpdater(mainWindow, opts)
  }
}
