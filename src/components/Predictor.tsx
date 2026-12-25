import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
} from "react-native";
import { predictAuto, type AutoPrediction } from "@/api";
import { colors } from "@/theme";
import { REFRESH, fmtPct, fmtPrice, pctText } from "@/format";

export default function Predictor({
  symbol,
  interval,
  livePrice,
}: {
  symbol: string;
  interval: string;
  livePrice?: number | null;
}) {
  const [result, setResult] = useState<AutoPrediction | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const liveRef = useRef(livePrice);
  const inFlightRef = useRef(false);
  const genRef = useRef(0);
  const lastFetchRef = useRef(0);

  useEffect(() => {
    liveRef.current = livePrice;
  }, [livePrice]);

  const fetchData = useCallback(() => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    lastFetchRef.current = Date.now();
    const gen = genRef.current;
    setRefreshing(true);
    predictAuto(symbol, interval, liveRef.current ?? undefined)
      .then((r) => {
        if (gen !== genRef.current) return;
        setResult(r);
        setError(null);
      })
      .catch((e) => {
        if (gen !== genRef.current) return;
        setError(e instanceof Error ? e.message : "Error al predecir");
      })
      .finally(() => {
        if (gen !== genRef.current) return;
        inFlightRef.current = false;
        setRefreshing(false);
        setLoading(false);
      });
  }, [symbol, interval]);

  useEffect(() => {
    genRef.current += 1;
    inFlightRef.current = false;
    const cfg = REFRESH[interval] ?? { ms: 60_000, label: "1 min" };
    const t = setTimeout(() => {
      setResult(null);
      setError(null);
      setLoading(true);
      setRefreshing(false);
      fetchData();
    }, 0);
    const id = setInterval(fetchData, cfg.ms);
    return () => {
      clearTimeout(t);
      clearInterval(id);
    };
  }, [fetchData, interval]);

  useEffect(() => {
    if (
      livePrice == null ||
      !result ||
      result.price == null ||
      result.price <= 0
    )
      return;
    const diff = Math.abs(livePrice - result.price) / result.price;
    if (diff >= 0.005 && Date.now() - lastFetchRef.current > 2000) {
      fetchData();
    }
  }, [livePrice, result, fetchData]);

  const refresh = REFRESH[interval] ?? { ms: 60_000, label: "1 min" };
  const price = result?.price ?? null;

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Predicter — rango probable</Text>
        {(loading || refreshing) && (
          <ActivityIndicator size="small" color={colors.muted} />
        )}
      </View>
      <Text style={styles.sub}>
        {result
          ? `temporalidad ${result.interval?.toUpperCase()} · precio base ${fmtPrice(
              result.price,
            )} · σ/hora (1h) ${
              result.sigma_hour != null
                ? `${(result.sigma_hour * 100).toFixed(2)}%`
                : "—"
            } · bootstrap ${result.paths ?? "—"} rutas`
          : `temporalidad ${interval.toUpperCase()} · bootstrap histórico`}
      </Text>

      {loading && !result && !error && (
        <Text style={styles.muted}>Calculando…</Text>
      )}
      {error && !result && <Text style={styles.err}>{error}</Text>}

      {result && (
        <Text style={styles.sectionTitle}>Velas bajas y altas más probables para invertir</Text>
      )}

      {result?.horizons?.map((h) => {
        const max = h.max_reached;
        const min = h.min_reached;
        const potential =
          min?.p50 != null && max?.p50 != null && min.p50 > 0
            ? ((max.p50 / min.p50) - 1) * 100
            : null;
        return (
          <View key={h.key} style={styles.horizonCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.hLabel}>{h.label}</Text>
              <Text style={styles.hBase}>
                base {h.base} · {h.steps} {h.steps === 1 ? "paso" : "pasos"} · n=
                {h.n_candles ?? "—"}
              </Text>
            </View>

            <View style={styles.cols}>
              <View style={styles.col}>
                <Text style={styles.colTitleBad}>↓ Vela baja (comprar)</Text>
                <View style={styles.priceRow}>
                  <Text style={styles.badPrice}>{fmtPrice(min?.p50)}</Text>
                  <Text style={styles.badgeBad}>
                    {pctText(price, min?.p50)}
                  </Text>
                </View>
                <Text style={styles.range}>
                  p25–p75: {fmtPrice(min?.p25)} ({pctText(price, min?.p25)}) –{" "}
                  {fmtPrice(min?.p75)} ({pctText(price, min?.p75)})
                </Text>
              </View>

              <View style={styles.col}>
                <Text style={styles.colTitleGood}>↑ Vela alta (vender)</Text>
                <View style={styles.priceRow}>
                  <Text style={styles.goodPrice}>{fmtPrice(max?.p50)}</Text>
                  <Text style={styles.badgeGood}>
                    {pctText(price, max?.p50)}
                  </Text>
                </View>
                <Text style={styles.range}>
                  p25–p75: {fmtPrice(max?.p25)} ({pctText(price, max?.p25)}) –{" "}
                  {fmtPrice(max?.p75)} ({pctText(price, max?.p75)})
                </Text>
              </View>
            </View>

            <View style={styles.bottomRow}>
              <Text style={styles.potential}>
                Potencial{" "}
                {potential != null
                  ? `${potential >= 0 ? "+" : ""}${potential.toFixed(2)}%`
                  : "—"}
              </Text>
              <Text style={styles.bias}>
                <Text style={{ color: colors.good }}>
                  ↑ {fmtPct(h.close_above)}
                </Text>
                {"  "}
                <Text style={{ color: colors.bad }}>
                  ↓ {fmtPct(h.close_below)}
                </Text>
              </Text>
            </View>
          </View>
        );
      })}

      {result && (
        <Text style={styles.footer}>
          «Vela baja/alta» = mediana (p50) del mínimo/máximo alcanzado en las
          rutas simuladas (~50% llegan al menos a ese nivel). Potencial = recorrido
          mínimo→máximo (no garantiza orden ni comisiones). «↑/↓» = probabilidad de
          cierre arriba/abajo del precio actual. Se actualiza cada{" "}
          {refresh.label} según la temporalidad ({interval}) con precio en vivo.
          Bootstrap histórico, no es certeza ni asesoría.
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginTop: 14,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: { color: colors.fg, fontSize: 15, fontWeight: "600" },
  sectionTitle: {
    color: colors.fg,
    fontSize: 13,
    fontWeight: "600",
    marginTop: 4,
    marginBottom: 8,
  },
  sub: { color: colors.muted, fontSize: 11, marginTop: 2, marginBottom: 10 },
  muted: { color: colors.muted, fontSize: 13, marginVertical: 6 },
  err: { color: colors.bad, fontSize: 13, marginVertical: 6 },
  horizonCard: {
    backgroundColor: colors.elevated,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
  },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  hLabel: { color: colors.fg, fontSize: 13, fontWeight: "600" },
  hBase: { color: colors.muted, fontSize: 10 },
  cols: { flexDirection: "row", gap: 8 },
  col: { flex: 1 },
  colTitleBad: { color: colors.bad, fontSize: 11, fontWeight: "600" },
  colTitleGood: { color: colors.good, fontSize: 11, fontWeight: "600" },
  priceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 2,
    flexWrap: "wrap",
  },
  badPrice: {
    color: colors.bad,
    fontSize: 15,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  goodPrice: {
    color: colors.good,
    fontSize: 15,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  badgeBad: {
    color: colors.bad,
    backgroundColor: "rgba(239,68,68,0.15)",
    fontSize: 10,
    fontWeight: "600",
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
    overflow: "hidden",
  },
  badgeGood: {
    color: colors.good,
    backgroundColor: "rgba(34,197,94,0.15)",
    fontSize: 10,
    fontWeight: "600",
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
    overflow: "hidden",
  },
  range: { color: colors.muted, fontSize: 9, marginTop: 4 },
  bottomRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 8,
    paddingTop: 6,
    borderTopColor: colors.line,
    borderTopWidth: 1,
  },
  potential: {
    color: colors.accent,
    fontSize: 12,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  bias: { fontSize: 11, fontWeight: "600", fontVariant: ["tabular-nums"] },
  footer: { color: colors.muted, fontSize: 10, marginTop: 6, lineHeight: 15 },
});
