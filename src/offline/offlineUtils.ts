/** Format bytes cleanly for storage usage UI */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

/** Format seconds as M:SS */
export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

/** Format listening seconds as compact human readout (e.g., 2h 14m or 18m) */
export function formatListeningDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 60) return `${Math.max(0, Math.round(seconds || 0))} s`;
  const totalMin = Math.floor(seconds / 60);
  const hrs = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  if (hrs === 0) return `${mins} min`;
  return `${hrs} h ${mins} min`;
}

/** Sanitize arbitrary string into a Firestore-safe document ID matching ^[a-zA-Z0-9_-]+$ */
export function sanitizeDocId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 120);
  return cleaned || 'track-item';
}

/** Calculate total bytes and percentage against a soft budget */
export function computeStorageSummary(
  sizes: number[],
  budgetBytes = 100 * 1024 * 1024
): { totalBytes: number; count: number; percentUsed: number } {
  const totalBytes = sizes.reduce((sum, n) => sum + Math.max(0, n || 0), 0);
  const percentUsed = Math.max(0, Math.min(100, (totalBytes / Math.max(1, budgetBytes)) * 100));
  return { totalBytes, count: sizes.length, percentUsed };
}
