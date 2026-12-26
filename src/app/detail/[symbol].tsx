import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import {
  getCandles,
  getNews,
  getScore,
  getSeries,
  refreshCandles,
  SYMBOL_NAMES,
  type NewsArticle,
  type Score,
} from "@/api";
import { useLivePrice } from "@/hooks/useLivePrice";
import { useScreenerSocket } from "@/hooks/useScreenerSocket";
import CandlestickChart, {
  type ChartCandle,
  type LinePoint,
} from "@/components/CandlestickChart";
import Predictor from "@/components/Predictor";
import PaperTrade from "@/components/PaperTrade";
import { buildBreakdown, buildMetrics, etaLabel } from "@/scoreLogic";
import { colors } from "@/theme";
import { INTERVALS, fmtPrice, timeAgo, type Interval } from "@/format";

type RawCandle = {
  openTime: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
};

function toChartCandles(list: RawCandle[]): ChartCandle[] {
  return list.map((x) => ({
    time: Math.floor(new Date(x.openTime).getTime() / 1000),
    open: x.open,
    high: x.high,
    low: x.low,
    close: x.close,
    volume: x.volume,
  }));
}

const TONE: Record<string, string> = {
  good: colors.good,
  bad: colors.bad,
  muted: colors.muted,
  fg: colors.fg,
};

export default function DetailScreen() {
  const params = useLocalSearchParams();
  const symbol = String(params.symbol ?? "").toUpperCase();
  const rawInterval = String(params.interval ?? "1d");
  const initialInterval: Interval = (INTERVALS as readonly string[]).includes(
    rawInterval,
  )
    ? (rawInterval as Interval)
    : "1d";

  const [interval, setTimeframe] = useState<Interval>(initialInterval);
  const [score, setScore] = useState<Score | null>(null);
  const [candles, setCandles] = useState<ChartCandle[]>([]);
  const [ema50, setEma50] = useState<LinePoint[]>([]);
  const [ema200, setEma200] = useState<LinePoint[]>([]);
  const [news, setNews] = useState<NewsArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const live = useLivePrice(symbol);

  useScreenerSocket(interval, (list) => {
    const s = list.find((x) => x.symbol === symbol);
    if (s && !s.error) setScore(s);
  });

  useEffect(() => {
    let active = true;
    const t = setTimeout(async () => {
      setLoading(true);
      setError(null);
      setScore(null);
      setEma50([]);
      setEma200([]);

      await refreshCandles(symbol, interval, 500);
      if (!active) return;
      const [s, c, ser] = await Promise.allSettled([
        getScore(symbol, interval),
        getCandles(symbol, interval, 300),
        getSeries(symbol, interval, 300),
      ]);
      if (!active) return;

      if (s.status === "fulfilled") {
        if (s.value.error) {
          setError("Sin datos suficientes para este activo en esta temporalidad.");
        } else {
          setScore(s.value);
        }
      }
      if (c.status === "fulfilled" && c.value.length >= 5) {
        setCandles(toChartCandles(c.value));
      }
      if (ser.status === "fulfilled" && !ser.value.error) {
        const toSec = (iso: string) =>
          Math.floor(new Date(iso).getTime() / 1000);
        setEma50(
          ser.value.points
            .filter((p) => p.ema50 != null)
            .map((p) => ({ time: toSec(p.openTime), value: p.ema50 as number })),
        );
        setEma200(
          ser.value.points
            .filter((p) => p.ema200 != null)
            .map((p) => ({ time: toSec(p.openTime), value: p.ema200 as number })),
        );
      }
      setLoading(false);
    }, 0);

    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [symbol, interval]);

  useEffect(() => {
    let active = true;
    const id = setInterval(async () => {
      try {
        await refreshCandles(symbol, interval, 300);
        if (!active) return;
        const [s, c, ser] = await Promise.allSettled([
          getScore(symbol, interval),
          getCandles(symbol, interval, 300),
          getSeries(symbol, interval, 300),
        ]);
        if (!active) return;
        if (s.status === "fulfilled" && !s.value.error) setScore(s.value);
        if (c.status === "fulfilled" && c.value.length >= 5) {
          setCandles(toChartCandles(c.value));
        }
        if (ser.status === "fulfilled" && !ser.value.error) {
          const toSec = (iso: string) =>
            Math.floor(new Date(iso).getTime() / 1000);
          setEma50(
            ser.value.points
              .filter((p) => p.ema50 != null)
              .map((p) => ({ time: toSec(p.openTime), value: p.ema50 as number })),
          );
          setEma200(
            ser.value.points
              .filter((p) => p.ema200 != null)
              .map((p) => ({ time: toSec(p.openTime), value: p.ema200 as number })),
          );
        }
      } catch {}
    }, 60_000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, [symbol, interval]);

  useEffect(() => {
    let active = true;
    getNews(symbol, 5)
      .then((list) => {
        if (active) setNews(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [symbol]);

  const price = live.price ?? score?.price ?? null;
  const change = live.changePct ?? score?.change_24h ?? null;
  const breakdown = buildBreakdown(score);
  const metrics = buildMetrics(score, live.changePct ?? null);
  const eta = etaLabel(score);

  return (
    <>
      <Stack.Screen options={{ title: `${symbol} · ${interval.toUpperCase()}` }} />
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.symbolName}>
              {SYMBOL_NAMES[symbol] ?? symbol}
            </Text>
            <Text style={styles.mutedSmall}>
              {symbol} · {interval.toUpperCase()}
            </Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={styles.scoreBig}>
              {score ? score.score.toFixed(1) : "—"}
            </Text>
            <Text style={styles.mutedSmall}>Score</Text>
          </View>
        </View>

        <View style={styles.priceRow}>
          <Text style={styles.price}>{fmtPrice(price)}</Text>
          {change != null && (
            <Text
              style={[
                styles.change,
                { color: change >= 0 ? colors.good : colors.bad },
              ]}
            >
              {change >= 0 ? "+" : ""}
              {change.toFixed(2)}%
            </Text>
          )}
          <View
            style={[
              styles.dot,
              { backgroundColor: live.connected ? colors.good : colors.warn },
            ]}
          />
          <Text style={styles.mutedSmall}>
            {live.connected ? "en vivo" : "sin conexión"}
          </Text>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
        >
          {INTERVALS.map((tf) => (
            <Pressable
              key={tf}
              onPress={() => setTimeframe(tf)}
              style={[styles.chip, interval === tf && styles.chipActive]}
            >
              <Text
                style={[
                  styles.chipText,
                  interval === tf && { color: "#fff" },
                ]}
              >
                {tf.toUpperCase()}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        {loading && !score && (
          <View style={styles.loadingBox}>
            <ActivityIndicator color={colors.accent} />
            <Text style={styles.mutedSmall}>
              Cargando velas de {interval.toUpperCase()}…
            </Text>
          </View>
        )}

        {error && <Text style={styles.error}>{error}</Text>}

        {score && (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>
                Score · {interval.toUpperCase()}
              </Text>
              <View
                style={[
                  styles.actionBadge,
                  score.action === "BUY"
                    ? { backgroundColor: "rgba(34,197,94,0.15)" }
                    : { backgroundColor: colors.elevated },
                ]}
              >
                <Text
                  style={[
                    styles.actionText,
                    {
                      color: score.action === "BUY" ? colors.good : colors.muted,
                    },
                  ]}
                >
                  {score.action}
                </Text>
              </View>
            </View>
            {eta && <Text style={styles.eta}>{eta}</Text>}

            <View style={styles.metrics}>
              {metrics.map((m) => (
                <View key={m.label} style={styles.metric}>
                  <Text style={styles.mutedSmall}>{m.label}</Text>
                  <Text
                    style={[
                      styles.metricValue,
                      { color: TONE[m.tone] ?? colors.fg },
                    ]}
                  >
                    {m.value}
                  </Text>
                </View>
              ))}
            </View>

            {breakdown.map((b) => {
              const v = b.value;
              const barColor =
                v == null
                  ? colors.elevated
                  : v >= 50
                    ? colors.good
                    : v >= 25
                      ? colors.warn
                      : colors.bad;
              return (
                <View key={b.label} style={{ marginTop: 10 }}>
                  <View style={styles.barLabelRow}>
                    <Text style={styles.barLabel}>{b.label}</Text>
                    <Text style={styles.barValue}>
                      {v != null ? `${v.toFixed(1)}/100` : "—"}
                    </Text>
                  </View>
                  <View style={styles.barTrack}>
                    <View
                      style={[
                        styles.barFill,
                        { width: `${v ?? 0}%`, backgroundColor: barColor },
                      ]}
                    />
                  </View>
                  <Text style={styles.barHint}>{b.hint}</Text>
                </View>
              );
            })}
          </View>
        )}

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Gráfico · {interval.toUpperCase()}</Text>
          <CandlestickChart
            data={candles}
            interval={interval}
            support={score?.support ?? undefined}
            resistance={score?.resistance ?? undefined}
            ema50={ema50}
            ema200={ema200}
            livePrice={live.price}
            height={310}
          />
          <View style={styles.legend}>
            <Text style={[styles.legendItem, { color: colors.accent }]}>
              EMA50
            </Text>
            <Text style={[styles.legendItem, { color: colors.warn }]}>
              EMA200
            </Text>
            <Text style={[styles.legendItem, { color: colors.good }]}>
              Soporte
            </Text>
            <Text style={[styles.legendItem, { color: colors.bad }]}>
              Resistencia
            </Text>
            <Text style={styles.legendItem}>Volumen</Text>
          </View>
        </View>

        <PaperTrade symbol={symbol} price={price} />

        <Predictor symbol={symbol} interval={interval} livePrice={live.price} />

        {news.length > 0 && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Noticias del activo</Text>
            {news.map((n, i) => (
              <View
                key={`${i}-${n.title}`}
                style={[styles.newsItem, i === news.length - 1 && { borderBottomWidth: 0 }]}
              >
                <Text style={styles.newsTitle}>{n.title}</Text>
                <Text style={styles.mutedSmall}>
                  {n.source} · {timeAgo(n.published_at)} · {n.sentiment}
                </Text>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 40 },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  symbolName: { color: colors.fg, fontSize: 18, fontWeight: "700" },
  mutedSmall: { color: colors.muted, fontSize: 11, marginTop: 1 },
  scoreBig: {
    color: colors.fg,
    fontSize: 26,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  priceRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 8,
    marginTop: 6,
    flexWrap: "wrap",
  },
  price: {
    color: colors.fg,
    fontSize: 28,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  change: { fontSize: 14, fontWeight: "600", fontVariant: ["tabular-nums"] },
  dot: { width: 7, height: 7, borderRadius: 4 },
  chips: { gap: 6, paddingVertical: 12 },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    marginRight: 6,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.muted, fontSize: 12, fontWeight: "600" },
  loadingBox: { alignItems: "center", paddingVertical: 24, gap: 8 },
  error: { color: colors.bad, fontSize: 13, marginBottom: 8 },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginTop: 12,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  cardTitle: { color: colors.fg, fontSize: 14, fontWeight: "600" },
  actionBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 7 },
  actionText: { fontSize: 11, fontWeight: "700" },
  eta: { color: colors.muted, fontSize: 11, marginTop: 3 },
  metrics: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 10,
  },
  metric: {
    width: "48%",
    backgroundColor: colors.elevated,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 7,
  },
  metricValue: {
    fontSize: 13,
    fontWeight: "600",
    marginTop: 1,
    fontVariant: ["tabular-nums"],
  },
  barLabelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  barLabel: { color: colors.muted, fontSize: 12 },
  barValue: {
    color: colors.fg,
    fontSize: 12,
    fontVariant: ["tabular-nums"],
  },
  barTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.elevated,
    overflow: "hidden",
  },
  barFill: { height: 6, borderRadius: 3 },
  barHint: { color: colors.muted, fontSize: 10, marginTop: 3 },
  legend: { flexDirection: "row", gap: 12, marginTop: 8 },
  legendItem: { fontSize: 10, fontWeight: "600" },
  newsItem: {
    paddingVertical: 8,
    borderBottomColor: colors.line,
    borderBottomWidth: 1,
  },
  newsTitle: { color: colors.fg, fontSize: 12, lineHeight: 17 },
});
