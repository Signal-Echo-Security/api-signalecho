import type { PublishedAlert } from "@signalecho/contracts";

export interface PublishedAlertSnapshotSource {
  withPublishedSnapshot<T>(copy: (alerts: readonly PublishedAlert[]) => Promise<T>): Promise<T>;
}

export interface PublishedAlertProjection {
  replace(alerts: readonly PublishedAlert[]): Promise<void>;
}

export function rebuildAlertProjection(
  source: PublishedAlertSnapshotSource,
  projection: PublishedAlertProjection,
): Promise<number> {
  return source.withPublishedSnapshot(async (alerts) => {
    await projection.replace(alerts);
    return alerts.length;
  });
}
