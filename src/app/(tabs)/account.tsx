import React, { useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { getApiUrl, getDefaultApiUrl, setApiOverride } from "@/api";
import { useAuth } from "@/auth";
import { colors } from "@/theme";

export default function AccountScreen() {
  const { user, logout } = useAuth();
  const [url, setUrl] = useState(getApiUrl());
  const [error, setError] = useState<string | null>(null);

  async function saveUrl(reset = false) {
    setError(null);
    if (reset) {
      await setApiOverride(null);
      await logout();
      return;
    }
    if (!/^https?:\/\/.+/.test(url.trim())) {
      setError("La URL debe empezar con http:// o https://");
      return;
    }
    await setApiOverride(url.trim());
    await logout();
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {(user?.name || user?.email || "M").trim().charAt(0).toUpperCase()}
          </Text>
        </View>
        <Text style={styles.name}>{user?.name ?? "Cuenta"}</Text>
        <Text style={styles.email}>{user?.email ?? "—"}</Text>
        {user?.role === "admin" && (
          <View style={styles.adminBadge}>
            <Text style={styles.adminText}>admin</Text>
          </View>
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Conexión al backend</Text>
        <Text style={styles.label}>URL de la API</Text>
        <TextInput
          value={url}
          onChangeText={setUrl}
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="http://192.168.0.10:8000"
          placeholderTextColor={colors.muted}
          style={styles.input}
        />
        <Text style={styles.help}>
          Emulador Android: http://10.0.2.2:8000 · Teléfono físico: http://IP-LAN:8000
          (misma WiFi y backend escuchando en 0.0.0.0). Al guardar se cierra la
          sesión para reconectar contra el nuevo servidor.
        </Text>
        {error && <Text style={styles.error}>{error}</Text>}
        <View style={styles.row}>
          <Pressable onPress={() => saveUrl(false)} style={styles.saveBtn}>
            <Text style={styles.saveText}>Guardar y reconectar</Text>
          </Pressable>
          <Pressable onPress={() => saveUrl(true)} style={styles.resetBtn}>
            <Text style={styles.resetText}>Por defecto</Text>
          </Pressable>
        </View>
        <Text style={styles.small}>
          Valor por defecto: {getDefaultApiUrl()}
        </Text>
      </View>

      <Pressable onPress={logout} style={styles.logout}>
        <Text style={styles.logoutText}>Cerrar sesión</Text>
      </Pressable>

      <Text style={styles.footer}>
        Meridian · herramienta educativa, no es asesoría financiera.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 40 },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 14,
    padding: 16,
    alignItems: "center",
    marginBottom: 12,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: "#fff", fontSize: 22, fontWeight: "700" },
  name: { color: colors.fg, fontSize: 17, fontWeight: "600", marginTop: 10 },
  email: { color: colors.muted, fontSize: 12, marginTop: 2 },
  adminBadge: {
    marginTop: 8,
    backgroundColor: "rgba(96,165,250,0.15)",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  adminText: { color: colors.accent, fontSize: 11, fontWeight: "700" },
  sectionTitle: {
    color: colors.fg,
    fontSize: 14,
    fontWeight: "600",
    alignSelf: "flex-start",
    marginBottom: 8,
  },
  label: { color: colors.muted, fontSize: 11, alignSelf: "flex-start" },
  input: {
    alignSelf: "stretch",
    backgroundColor: colors.bg,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    color: colors.fg,
    fontSize: 13,
    marginTop: 6,
  },
  help: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 8,
    alignSelf: "flex-start",
  },
  error: { color: colors.bad, fontSize: 12, marginTop: 8, alignSelf: "flex-start" },
  row: { flexDirection: "row", gap: 8, marginTop: 12, alignSelf: "stretch" },
  saveBtn: {
    flex: 1,
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: "center",
  },
  saveText: { color: "#fff", fontSize: 12, fontWeight: "700" },
  resetBtn: {
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    alignItems: "center",
  },
  resetText: { color: colors.muted, fontSize: 12, fontWeight: "600" },
  small: { color: colors.muted, fontSize: 10, marginTop: 8, alignSelf: "flex-start" },
  logout: {
    borderColor: "rgba(239,68,68,0.4)",
    borderWidth: 1,
    backgroundColor: "rgba(239,68,68,0.1)",
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
    marginTop: 4,
  },
  logoutText: { color: colors.bad, fontSize: 14, fontWeight: "600" },
  footer: {
    color: colors.muted,
    fontSize: 11,
    textAlign: "center",
    marginTop: 20,
  },
});
