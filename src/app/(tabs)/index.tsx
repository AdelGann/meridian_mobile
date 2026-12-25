import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import {
  getScore,
  getTickers,
  SYMBOL_NAMES,
  type Score,
  type Ticker,
} from "@/api";
import { useScreenerSocket } from "@/hooks/useScreenerSocket";
import { colors } from "@/theme";
import { INTERVALS, fmtPrice, type Interval } from "@/format";

const WATCHLIST = [
  "BTCUSDT",
  "ETHUSDT",
  "SOLUSDT",
  "LINKUSDT",
  "AVAXUSDT",
  "BNBUSDT",
];

function scoreColor(score: number) {
  if (score >= 75) return colors.good;
  if (score >= 50) return colors.warn;
  return colors.muted;
}

export default function ScreenerScreen() {
  const router = useRouter();
  const [interval, setTimeframe] = useState<Interval>("1d");
  const [tab, setTab] = useState<"watchlist" | "market">("watchlist");
  const [tickers, setTickers] = useState<Ticker[]>([]);
  const [scores, setScores] = useState<Record<string, Score>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const wsConnected = useScreenerSocket(interval, (list) => {
    setScores((prev) => {
      const next = { ...prev };
      for (const s of list) if (!s.error) next[s.symbol] = s;
      return next;
    });
  });

  const loadTickers = useCallback(async () => {
    try {
      const t = await getTickers();
      setTickers(t);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error al cargar mercado");
    }
  }, []);

  const loadScores = useCallback(async (tf: Interval) => {
    const res = await Promise.all(
      WATCHLIST.map((s) => getScore(s, tf).catch(() => null)),
    );
    const next: Record<string, Score> = {};
    for (const s of res) if (s && !s.error) next[s.symbol] = s;
    setScores(next);
  }, []);

  useEffect(() => {
    let active = true;
    const t = setTimeout(async () => {
      try {
        const list = await getTickers();
        if (active) {
          setTickers(list);
          setError(null);
        }
      } catch (e) {
        if (active) {
          setError(e instanceof Error ? e.message : "Error al cargar mercado");
        }
      } finally {
        if (active) setLoading(false);
      }
    }, 0);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const t = setTimeout(async () => {
      const res = await Promise.all(
        WATCHLIST.map((s) => getScore(s, interval).catch(() => null)),
      );
      if (!active) return;
      const next: Record<string, Score> = {};
      for (const s of res) if (s && !s.error) next[s.symbol] = s;
      setScores(next);
    }, 0);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [interval]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([loadTickers(), loadScores(interval)]);
    setRefreshing(false);
  }, [interval, loadTickers, loadScores]);

  const tickerMap = useMemo(
    () => new Map(tickers.map((t) => [t.symbol, t])),
    [tickers],
  );

  const market = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...tickers]
      .sort((a, b) => b.quoteVolume - a.quoteVolume)
      .filter(
        (t) =>
          !q ||
          t.symbol.toLowerCase().includes(q) ||
          t.baseAsset.toLowerCase().includes(q),
      )
      .slice(0, 60);
  }, [tickers, query]);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={colors.accent}
        />
      }
    >
      <Text style={styles.h1}>Screener</Text>
      <Text style={styles.sub}>
        Binance Spot · señales en tiempo real para tu watchlist
      </Text>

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

      <View style={styles.statusRow}>
        <View
          style={[
            styles.dot,
            { backgroundColor: wsConnected ? colors.good : colors.warn },
          ]}
        />
        <Text style={styles.statusText}>
          {wsConnected
            ? `en vivo (WS) · ${interval.toUpperCase()}`
            : "sin tiempo real"}
        </Text>
      </View>

      <View style={styles.tabRow}>
        {(["watchlist", "market"] as const).map((t) => (
          <Pressable
            key={t}
            onPress={() => setTab(t)}
            style={[styles.tabBtn, tab === t && styles.tabActive]}
          >
            <Text
              style={[styles.tabText, tab === t && { color: "#fff" }]}
            >
              {t === "watchlist" ? "Watchlist" : "Mercado"}
            </Text>
          </Pressable>
        ))}
      </View>

      {error && <Text style={styles.error}>{error}</Text>}

      {tab === "watchlist" ? (
        loading && !Object.keys(scores).length ? (
          <ActivityIndicator color={colors.accent} style={{ marginTop: 30 }} />
        ) : (
          WATCHLIST.map((sym) => {
            const s = scores[sym];
            const t = tickerMap.get(sym);
            const price = s?.price ?? t?.price ?? null;
            const change = t?.change_24h ?? s?.change_24h ?? null;
            return (
              <Pressable
                key={sym}
                onPress={() =>
                  router.push(`/detail/${sym}?interval=${interval}`)
                }
                style={styles.card}
              >
                <View style={styles.rowTop}>
                  <View>
                    <Text style={styles.symbol}>
                      {SYMBOL_NAMES[sym] ?? sym}
                    </Text>
                    <Text style={styles.mutedSmall}>{sym}</Text>
                  </View>
                  <View style={{ alignItems: "flex-end" }}>
                    <Text style={styles.price}>{fmtPrice(price)}</Text>
                    <Text
                      style={[
                        styles.change,
                        {
                          color:
                            change == null
                              ? colors.muted
                              : change >= 0
                                ? colors.good
                                : colors.bad,
                        },
                      ]}
                    >
                      {change != null
                        ? `${change >= 0 ? "+" : ""}${change.toFixed(2)}% 24h`
                        : "—"}
                    </Text>
                  </View>
                </View>
                <View style={styles.rowBottom}>
                  <Text style={styles.meta}>
                    RSI {s?.rsi != null ? Math.round(s.rsi) : "—"}
                    {"   "}
                    Soporte{" "}
                    {s?.dist_support != null
                      ? `${s.dist_support >= 0 ? "+" : ""}${s.dist_support.toFixed(2)}%`
                      : "—"}
                  </Text>
                  <View style={styles.scoreWrap}>
                    <Text
                      style={[
                        styles.scoreBadge,
                        { color: s ? scoreColor(s.score) : colors.muted },
                      ]}
                    >
                      {s ? s.score.toFixed(1) : "—"}
                    </Text>
                    <View
                      style={[
                        styles.actionBadge,
                        s?.action === "BUY"
                          ? { backgroundColor: "rgba(34,197,94,0.15)" }
                          : { backgroundColor: colors.elevated },
                      ]}
                    >
                      <Text
                        style={[
                          styles.actionText,
                          {
                            color:
                              s?.action === "BUY" ? colors.good : colors.muted,
                          },
                        ]}
                      >
                        {s?.action ?? "—"}
                      </Text>
                    </View>
                  </View>
                </View>
              </Pressable>
            );
          })
        )
      ) : (
        <>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Buscar activo o símbolo…"
            placeholderTextColor={colors.muted}
            style={styles.search}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {market.map((t) => (
            <Pressable
              key={t.symbol}
              onPress={() =>
                router.push(`/detail/${t.symbol}?interval=${interval}`)
              }
              style={styles.marketRow}
            >
              <View>
                <Text style={styles.symbol}>{t.baseAsset}</Text>
                <Text style={styles.mutedSmall}>{t.symbol}</Text>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Text style={styles.price}>{fmtPrice(t.price)}</Text>
                <Text
                  style={[
                    styles.change,
                    {
                      color: t.change_24h >= 0 ? colors.good : colors.bad,
                    },
                  ]}
                >
                  {t.change_24h >= 0 ? "+" : ""}
                  {t.change_24h.toFixed(2)}%
                </Text>
              </View>
            </Pressable>
          ))}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 40 },
  h1: { color: colors.fg, fontSize: 24, fontWeight: "700" },
  sub: { color: colors.muted, fontSize: 13, marginTop: 2, marginBottom: 12 },
  chips: { gap: 6, paddingVertical: 4 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    marginRight: 6,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.muted, fontSize: 12, fontWeight: "600" },
  statusRow: { flexDirection: "row", alignItems: "center", marginTop: 8 },
  dot: { width: 7, height: 7, borderRadius: 4, marginRight: 6 },
  statusText: { color: colors.muted, fontSize: 12 },
  tabRow: { flexDirection: "row", gap: 8, marginTop: 12, marginBottom: 10 },
  tabBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  tabActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  tabText: { color: colors.muted, fontSize: 13, fontWeight: "600" },
  error: { color: colors.bad, fontSize: 13, marginBottom: 8 },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  rowTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  rowBottom: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 10,
  },
  symbol: { color: colors.fg, fontSize: 15, fontWeight: "600" },
  mutedSmall: { color: colors.muted, fontSize: 11, marginTop: 1 },
  price: {
    color: colors.fg,
    fontSize: 15,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
  change: { fontSize: 11, marginTop: 1, fontVariant: ["tabular-nums"] },
  meta: { color: colors.muted, fontSize: 11, fontVariant: ["tabular-nums"] },
  scoreWrap: { flexDirection: "row", alignItems: "center", gap: 8 },
  scoreBadge: { fontSize: 15, fontWeight: "700", fontVariant: ["tabular-nums"] },
  actionBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 },
  actionText: { fontSize: 10, fontWeight: "700" },
  search: {
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    color: colors.fg,
    fontSize: 13,
    marginBottom: 10,
  },
  marketRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderBottomColor: colors.line,
    borderBottomWidth: 1,
  },
});
