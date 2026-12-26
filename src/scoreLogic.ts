import type { Score } from "@/api";

const round1 = (n: number) => Math.round(n * 10) / 10;

function touchesText(n?: number | null) {
  if (!n) return "";
  return ` · ${n} ${n === 1 ? "toque" : "toques"}`;
}

export type BreakdownItem = {
  label: string;
  weight: number;
  value: number | null;
  hint: string;
};

export function buildBreakdown(score: Score | null): BreakdownItem[] {
  const dist = score?.dist_support;

  return [
    {
      label: "Tendencia",
      weight: 0.25,
      value: score ? round1(score.trend_score ?? 0) : null,
      hint: score?.ema_state
        ? score.ema_state === "above"
          ? "Precio > EMA200"
          : "Precio < EMA200"
        : "Precio = EMA200",
    },
    {
      label: "Soporte",
      weight: 0.35,
      value: score ? round1(score.support_score ?? 0) : null,
      hint:
        dist != null
          ? `Precio ${dist >= 0 ? "+" : ""}${dist.toFixed(2)}% vs soporte${touchesText(
              score?.support_touches,
            )}`
          : "Cercanía a soporte",
    },
    {
      label: "RSI",
      weight: 0.25,
      value: score ? round1(score.rsi_score ?? 0) : null,
      hint:
        score?.rsi != null
          ? `RSI ${score.rsi.toFixed(1)}${
              score.rsi >= 70
                ? " · sobrecompra"
                : score.rsi <= 30
                  ? " · sobreventa"
                  : ""
            }`
          : "RSI",
    },
    {
      label: "Volumen",
      weight: 0.15,
      value: score ? round1(score.volume_score ?? 0) : null,
      hint: (score?.volume_score ?? 0) >= 50 ? "Confirma" : "Bajo",
    },
  ];
}

export type MetricItem = {
  label: string;
  value: string;
  tone: "good" | "bad" | "muted" | "fg";
};

export function buildMetrics(
  score: Score | null,
  liveChange: number | null,
): MetricItem[] {
  const change = liveChange ?? score?.change_24h ?? null;
  const rsi = score?.rsi ?? null;
  return [
    {
      label: "RSI",
      value: rsi != null ? rsi.toFixed(2) : "—",
      tone:
        rsi == null
          ? "muted"
          : rsi < 30
            ? "good"
            : rsi > 70
              ? "bad"
              : "fg",
    },
    {
      label: "EMA 200",
      value:
        score?.ema200 != null
          ? score.ema200.toLocaleString("en-US", { maximumFractionDigits: 2 })
          : "—",
      tone: "fg",
    },
    {
      label: "Soporte",
      value:
        score?.support != null
          ? score.support.toLocaleString("en-US", { maximumFractionDigits: 4 })
          : "—",
      tone: "fg",
    },
    {
      label: "Sobre soporte",
      value:
        score?.dist_support != null
          ? `${score.dist_support >= 0 ? "+" : ""}${score.dist_support.toFixed(2)}%`
          : "—",
      tone: "fg",
    },
    {
      label: "Cambio 24h",
      value:
        change != null
          ? `${change >= 0 ? "+" : ""}${change.toFixed(2)}%`
          : "—",
      tone: change == null ? "muted" : change >= 0 ? "good" : "bad",
    },
    {
      label: "Tendencia",
      value:
        score?.ema_state === "above"
          ? "Alcista"
          : score?.ema_state === "below"
            ? "Bajista"
            : "—",
      tone:
        score?.ema_state === "above"
          ? "good"
          : score?.ema_state === "below"
            ? "bad"
            : "muted",
    },
  ];
}

export function etaLabel(score: Score | null): string | null {
  if (!score || score.eta_hours == null) return null;
  const h = score.eta_hours;
  let dur: string;
  if (h < 1) dur = `~${Math.max(1, Math.round(h * 60))} min`;
  else if (h < 48) dur = `~${h.toFixed(1)} h`;
  else if (h < 24 * 14) dur = `~${(h / 24).toFixed(1)} días`;
  else dur = `~${(h / (24 * 7)).toFixed(1)} sem.`;
  const target =
    score.eta_target != null
      ? `$${score.eta_target.toLocaleString("en-US", { maximumFractionDigits: 4 })}`
      : null;
  const prefix = score.action === "BUY" ? "Objetivo" : "Esperar";
  return target ? `${prefix} ${dur} → ${target}` : `${prefix} ${dur}`;
}
