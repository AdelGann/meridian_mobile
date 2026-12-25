export const INTERVALS = [
  "1m",
  "5m",
  "15m",
  "30m",
  "1h",
  "4h",
  "1d",
  "1w",
] as const;

export type Interval = (typeof INTERVALS)[number];

export const REFRESH: Record<string, { ms: number; label: string }> = {
  "1m": { ms: 5_000, label: "5 s" },
  "5m": { ms: 10_000, label: "10 s" },
  "15m": { ms: 20_000, label: "20 s" },
  "30m": { ms: 30_000, label: "30 s" },
  "1h": { ms: 60_000, label: "1 min" },
  "4h": { ms: 120_000, label: "2 min" },
  "1d": { ms: 300_000, label: "5 min" },
  "1w": { ms: 900_000, label: "15 min" },
};

export function decimalsFor(v: number) {
  const a = Math.abs(v);
  if (a >= 100) return 2;
  if (a >= 1) return 4;
  return 6;
}

export function fmtPrice(v?: number | null) {
  if (v == null) return "—";
  return `$${v.toLocaleString("en-US", {
    maximumFractionDigits: decimalsFor(v),
  })}`;
}

export function fmtPct(v?: number | null, digits = 1) {
  if (v == null) return "—";
  return `${(v * 100).toFixed(digits)}%`;
}

export function pctText(from: number | null, to?: number | null) {
  if (from == null || from <= 0 || to == null) return "";
  const p = ((to - from) / from) * 100;
  return `${p >= 0 ? "+" : ""}${p.toFixed(2)}%`;
}

export function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(diff) || diff < 0) return "ahora";
  const min = Math.floor(diff / 60000);
  if (min < 1) return "ahora";
  if (min < 60) return `hace ${min}m`;
  const h = Math.floor(min / 60);
  if (h < 24) return `hace ${h}h`;
  const d = Math.floor(h / 24);
  return `hace ${d}d`;
}
