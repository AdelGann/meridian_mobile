import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { colors } from "@/theme";
import { fmtPrice } from "@/format";
import {
  avgEntry,
  buyMarket,
  holdingsOf,
  loadPaper,
  savePaper,
  sellMarket,
  type PaperAccount,
} from "@/logic/paper";

export default function PaperTrade({
  symbol,
  price,
}: {
  symbol: string;
  price: number | null;
}) {
  const [account, setAccount] = useState<PaperAccount | null>(null);
  const [mode, setMode] = useState<"buy" | "sell">("buy");
  const [value, setValue] = useState("");
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(
    null,
  );

  useEffect(() => {
    let active = true;
    loadPaper().then((a) => {
      if (active) setAccount(a);
    });
    return () => {
      active = false;
    };
  }, []);

  const base = symbol.replace("USDT", "");

  const submit = useCallback(async () => {
    if (!account) return;
    if (price == null || price <= 0) {
      setMessage({ text: "Sin precio en vivo", ok: false });
      return;
    }
    const num = parseFloat(value.replace(",", ".")) || 0;
    const res =
      mode === "buy"
        ? buyMarket(account, symbol, num, price)
        : sellMarket(account, symbol, num, price);
    if (res.error) {
      setMessage({ text: res.error, ok: false });
      return;
    }
    setAccount(res.account);
    await savePaper(res.account);
    setMessage({
      text:
        mode === "buy"
          ? `Compra OK: ${num.toFixed(2)} USD`
          : `Venta OK: ${num.toFixed(6)} ${base}`,
      ok: true,
    });
    setValue("");
  }, [account, base, mode, price, symbol, value]);

  if (!account) {
    return (
      <View style={styles.card}>
        <ActivityIndicator size="small" color={colors.muted} />
      </View>
    );
  }

  const holdings = holdingsOf(account, symbol);
  const entry = avgEntry(account, symbol);
  const pnl = entry != null && price != null ? (price - entry) * holdings : null;
  const pnlPct =
    entry != null && price != null ? ((price - entry) / entry) * 100 : null;
  const recent = account.orders.filter((o) => o.symbol === symbol).slice(0, 3);

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Operar · Paper</Text>
        <Text style={styles.balance}>Saldo {fmtPrice(account.balance)}</Text>
      </View>

      {holdings > 0 && entry != null ? (
        <Text style={styles.position}>
          {holdings.toFixed(6)} {base} · entrada {fmtPrice(entry)} · P&L{" "}
          <Text style={{ color: (pnl ?? 0) >= 0 ? colors.good : colors.bad }}>
            {pnl != null
              ? `${pnl >= 0 ? "+" : "-"}$${Math.abs(pnl).toFixed(2)}${
                  pnlPct != null
                    ? ` (${pnlPct >= 0 ? "+" : ""}${pnlPct.toFixed(2)}%)`
                    : ""
                }`
              : "—"}
          </Text>
        </Text>
      ) : (
        <Text style={styles.muted}>Sin posición en {base}</Text>
      )}

      <View style={styles.toggle}>
        {(["buy", "sell"] as const).map((m) => {
          const active = mode === m;
          return (
            <Pressable
              key={m}
              onPress={() => {
                setMode(m);
                setMessage(null);
              }}
              style={[
                styles.toggleBtn,
                active && {
                  backgroundColor: m === "buy" ? colors.good : colors.bad,
                },
              ]}
            >
              <Text style={[styles.toggleText, active && { color: "#fff" }]}>
                {m === "buy" ? "Comprar" : "Vender"}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={styles.label}>
        {mode === "buy" ? "Monto (USD)" : `Cantidad (${base})`}
      </Text>
      <View style={styles.inputRow}>
        <TextInput
          value={value}
          onChangeText={(t) => {
            setValue(t);
            setMessage(null);
          }}
          keyboardType="decimal-pad"
          placeholder={
            mode === "buy" ? "100" : holdings > 0 ? holdings.toFixed(6) : "0.00"
          }
          placeholderTextColor={colors.muted}
          style={styles.input}
        />
        {mode === "sell" && holdings > 0 && (
          <Pressable
            onPress={() => setValue(String(holdings))}
            style={styles.maxBtn}
          >
            <Text style={styles.maxText}>Máx</Text>
          </Pressable>
        )}
      </View>

      {price != null && parseFloat(value.replace(",", ".")) > 0 && (
        <Text style={styles.helper}>
          {mode === "buy"
            ? `≈ ${((parseFloat(value.replace(",", ".")) || 0) / price).toFixed(6)} ${base}`
            : `≈ ${fmtPrice((parseFloat(value.replace(",", ".")) || 0) * price)}`}
        </Text>
      )}

      {message && (
        <Text
          style={[
            styles.message,
            { color: message.ok ? colors.good : colors.bad },
          ]}
        >
          {message.text}
        </Text>
      )}

      <Pressable
        onPress={submit}
        style={[
          styles.submit,
          { backgroundColor: mode === "buy" ? colors.good : colors.bad },
        ]}
      >
        <Text style={styles.submitText}>
          {mode === "buy" ? `Comprar ${base}` : `Vender ${base}`}
        </Text>
      </Pressable>

      {recent.length > 0 && (
        <View style={styles.recent}>
          {recent.map((o) => (
            <Text key={o.id} style={styles.recentItem}>
              {o.side === "buy" ? "Compra" : "Venta"} {o.quantity.toFixed(4)} @{" "}
              {fmtPrice(o.price)}
            </Text>
          ))}
        </View>
      )}

      <Text style={styles.foot}>
        Orden a mercado con precio en vivo · dinero virtual.
      </Text>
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
    marginTop: 12,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  title: { color: colors.fg, fontSize: 15, fontWeight: "600" },
  balance: {
    color: colors.accent,
    fontSize: 12,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
  muted: { color: colors.muted, fontSize: 12, marginBottom: 8 },
  position: {
    color: colors.muted,
    fontSize: 12,
    marginBottom: 8,
    fontVariant: ["tabular-nums"],
  },
  toggle: {
    flexDirection: "row",
    backgroundColor: colors.elevated,
    borderRadius: 10,
    padding: 3,
    marginTop: 6,
    marginBottom: 10,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: "center",
  },
  toggleText: { color: colors.muted, fontSize: 13, fontWeight: "600" },
  label: { color: colors.muted, fontSize: 11, marginBottom: 4 },
  inputRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  input: {
    flex: 1,
    backgroundColor: colors.bg,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    color: colors.fg,
    fontSize: 15,
    fontVariant: ["tabular-nums"],
  },
  maxBtn: {
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  maxText: { color: colors.accent, fontSize: 12, fontWeight: "600" },
  helper: {
    color: colors.muted,
    fontSize: 11,
    marginTop: 6,
    fontVariant: ["tabular-nums"],
  },
  message: { fontSize: 12, marginTop: 8, fontWeight: "600" },
  submit: {
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: "center",
    marginTop: 10,
  },
  submitText: { color: "#fff", fontSize: 14, fontWeight: "700" },
  recent: {
    marginTop: 10,
    paddingTop: 8,
    borderTopColor: colors.line,
    borderTopWidth: 1,
    gap: 2,
  },
  recentItem: { color: colors.muted, fontSize: 11, fontVariant: ["tabular-nums"] },
  foot: { color: colors.muted, fontSize: 10, marginTop: 8 },
});
