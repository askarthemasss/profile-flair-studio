import type { GithubSnapshot, MetricScope, ScopedMetricKey } from "../types.js";

/** Legacy discussion counts were placeholders, never confirmed measurements. */
export function metricScope(snapshot: GithubSnapshot, key: ScopedMetricKey): MetricScope {
  return snapshot.metricCoverage?.[key] ?? (key === "discussionAnswers" ? "unavailable" : "unknown");
}

export function measuredMetric(snapshot: GithubSnapshot, key: ScopedMetricKey): number | null {
  const scope = metricScope(snapshot, key);
  if (scope === "unavailable" || scope === "unknown") return null;
  return snapshot.totals[key];
}

const SCOPE_LABELS: Record<MetricScope, string> = {
  "rolling-year": "past year",
  "owned-repo-sample": "top 15 owned repos",
  "recent-public-events": "recent public events",
  "public-total": "public total",
  demo: "sample data",
  unavailable: "unavailable",
  unknown: "scope unknown",
};

const SHORT_LABELS: Record<MetricScope, string> = {
  ...SCOPE_LABELS,
  "owned-repo-sample": "repo sample",
  "recent-public-events": "recent",
  demo: "sample",
  unavailable: "n/a",
  unknown: "unknown",
};

export function metricScopeLabel(snapshot: GithubSnapshot, key: ScopedMetricKey): string {
  return SCOPE_LABELS[metricScope(snapshot, key)];
}

/** Keep the scope visible beside the count in small headline cards. */
export function metricDisplay(snapshot: GithubSnapshot, key: ScopedMetricKey, label: string): [string, string] {
  const scope = metricScope(snapshot, key);
  const value = measuredMetric(snapshot, key);
  return [`${label} (${SHORT_LABELS[scope]})`, value === null ? "—" : value.toLocaleString()];
}
