import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Linking,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { getNews, type NewsArticle } from "@/api";
import { colors } from "@/theme";
import { timeAgo } from "@/format";

function sentimentColor(s: NewsArticle["sentiment"]) {
  if (s === "positivo") return colors.good;
  if (s === "negativo") return colors.bad;
  return colors.muted;
}

export default function NewsScreen() {
  const [news, setNews] = useState<NewsArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const list = await getNews(undefined, 60);
      setNews(list);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error al cargar noticias");
    }
  }, []);

  useEffect(() => {
    let active = true;
    const t = setTimeout(async () => {
      try {
        const list = await getNews(undefined, 60);
        if (active) {
          setNews(list);
          setError(null);
        }
      } catch (e) {
        if (active) {
          setError(e instanceof Error ? e.message : "Error al cargar noticias");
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

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={styles.content}
      data={news}
      keyExtractor={(item, i) => `${i}-${item.title}`}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={colors.accent}
        />
      }
      ListHeaderComponent={
        <>
          <Text style={styles.h1}>Noticias</Text>
          <Text style={styles.sub}>
            Titulares reales (CoinTelegraph, Decrypt, CryptoSlate) con sentimiento
            estimado.
          </Text>
          {error && <Text style={styles.error}>{error}</Text>}
          {!error && news.length === 0 && (
            <Text style={styles.muted}>Sin noticias por ahora.</Text>
          )}
        </>
      }
      renderItem={({ item }) => (
        <Pressable
          onPress={() => Linking.openURL(item.url).catch(() => {})}
          style={styles.card}
        >
          <View style={styles.rowTop}>
            <Text style={styles.title}>{item.title}</Text>
            <View
              style={[
                styles.badge,
                { backgroundColor: `${sentimentColor(item.sentiment)}22` },
              ]}
            >
              <Text
                style={[styles.badgeText, { color: sentimentColor(item.sentiment) }]}
              >
                {item.sentiment}
              </Text>
            </View>
          </View>
          <View style={styles.metaRow}>
            <Text style={styles.meta}>
              {item.source} · {timeAgo(item.published_at)}
            </Text>
            <Text style={styles.tag}>{item.tag}</Text>
          </View>
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  center: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  content: { padding: 16, paddingBottom: 40 },
  h1: { color: colors.fg, fontSize: 22, fontWeight: "700" },
  sub: { color: colors.muted, fontSize: 12, marginTop: 2, marginBottom: 12 },
  error: { color: colors.bad, fontSize: 13, marginBottom: 8 },
  muted: { color: colors.muted, fontSize: 13 },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  rowTop: { flexDirection: "row", gap: 10, justifyContent: "space-between" },
  title: { color: colors.fg, fontSize: 13, fontWeight: "500", flex: 1, lineHeight: 18 },
  badge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, height: 20 },
  badgeText: { fontSize: 10, fontWeight: "700" },
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 8,
  },
  meta: { color: colors.muted, fontSize: 11 },
  tag: { color: colors.accent, fontSize: 11, fontWeight: "600" },
});
