import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/auth";
import { getApiUrl, getAuthConfig, setApiOverride } from "@/api";
import { colors } from "@/theme";

export default function LoginScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { login, register, loginDev } = useAuth();

  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [devEnabled, setDevEnabled] = useState(false);
  const [devEmail, setDevEmail] = useState("admin@meridian.dev");
  const [serverUrl, setServerUrl] = useState(getApiUrl());
  const [currentUrl, setCurrentUrl] = useState(getApiUrl());
  const [showServer, setShowServer] = useState(false);

  useEffect(() => {
    getAuthConfig().then((c) => {
      setDevEnabled(Boolean(c.dev_login_enabled));
      if (c.dev_admin_email) setDevEmail(c.dev_admin_email);
    });
  }, []);

  async function submit() {
    setError(null);
    if (!email.trim() || password.length < 6) {
      setError("Revisá correo y contraseña (mínimo 6 caracteres).");
      return;
    }
    if (mode === "register" && name.trim().length < 2) {
      setError("Ingresá tu nombre (mínimo 2 caracteres).");
      return;
    }
    setSubmitting(true);
    try {
      if (mode === "login") await login(email.trim(), password);
      else await register(name.trim(), email.trim(), password);
      router.replace("/");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error de autenticación");
    } finally {
      setSubmitting(false);
    }
  }

  async function saveServer() {
    setError(null);
    if (!/^https?:\/\/.+/.test(serverUrl.trim())) {
      setError("La URL debe empezar con http:// o https://");
      return;
    }
    await setApiOverride(serverUrl.trim());
    setCurrentUrl(getApiUrl());
    setShowServer(false);
  }

  async function onDevLogin() {
    setError(null);
    setSubmitting(true);
    try {
      await loginDev();
      router.replace("/");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error de login dev");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={[
          styles.container,
          { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 24 },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.brand}>Meridian</Text>
        <Text style={styles.tagline}>Señales transparentes y medibles</Text>

        <View style={styles.card}>
          <View style={styles.toggle}>
            {(["login", "register"] as const).map((m) => (
              <Pressable
                key={m}
                onPress={() => {
                  setMode(m);
                  setError(null);
                }}
                style={[styles.toggleBtn, mode === m && styles.toggleActive]}
              >
                <Text
                  style={[
                    styles.toggleText,
                    mode === m && { color: "#fff" },
                  ]}
                >
                  {m === "login" ? "Iniciar sesión" : "Registrarse"}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.title}>
            {mode === "login" ? "Bienvenido de vuelta" : "Crear cuenta"}
          </Text>
          <Text style={styles.subtitle}>
            {mode === "login"
              ? "Accedé a tu panel de señales."
              : "Empezá a usar Meridian en minutos."}
          </Text>

          {mode === "register" && (
            <>
              <Text style={styles.label}>Nombre</Text>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="Tu nombre"
                placeholderTextColor={colors.muted}
                style={styles.input}
                autoCapitalize="words"
              />
            </>
          )}

          <Text style={styles.label}>Correo</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="tu@correo.com"
            placeholderTextColor={colors.muted}
            style={styles.input}
            autoCapitalize="none"
            keyboardType="email-address"
            autoCorrect={false}
          />

          <Text style={styles.label}>Contraseña</Text>
          <TextInput
            value={password}
            onChangeText={setPassword}
            placeholder="••••••••"
            placeholderTextColor={colors.muted}
            style={styles.input}
            secureTextEntry
          />

          {error && <Text style={styles.error}>{error}</Text>}

          <Pressable
            onPress={submit}
            disabled={submitting}
            style={[styles.submit, submitting && { opacity: 0.6 }]}
          >
            {submitting ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Text style={styles.submitText}>
                {mode === "login" ? "Entrar" : "Registrarme"}
              </Text>
            )}
          </Pressable>

          {__DEV__ && devEnabled && (
            <Pressable
              onPress={onDevLogin}
              disabled={submitting}
              style={styles.devBtn}
            >
              <Text style={styles.devText}>
                Dev · Entrar como admin ({devEmail})
              </Text>
            </Pressable>
          )}

          <Pressable
            onPress={() => setShowServer((v) => !v)}
            style={styles.serverToggle}
          >
            <Text style={styles.serverToggleText} numberOfLines={1}>
              Servidor: {currentUrl}
            </Text>
          </Pressable>

          {showServer && (
            <View style={{ marginTop: 8 }}>
              <TextInput
                value={serverUrl}
                onChangeText={setServerUrl}
                autoCapitalize="none"
                autoCorrect={false}
                placeholder="http://192.168.0.10:8000"
                placeholderTextColor={colors.muted}
                style={styles.input}
              />
              <Text style={styles.serverHint}>
                Emulador: http://10.0.2.2:8000 · Teléfono: http://IP-LAN:8000
              </Text>
              <Pressable onPress={saveServer} style={styles.serverSave}>
                <Text style={styles.serverSaveText}>Guardar servidor</Text>
              </Pressable>
            </View>
          )}

          <Text style={styles.note}>
            Herramienta educativa, no es asesoría financiera.
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.bg },
  container: { paddingHorizontal: 20 },
  brand: {
    color: colors.fg,
    fontSize: 28,
    fontWeight: "700",
    textAlign: "center",
    letterSpacing: -0.5,
  },
  tagline: {
    color: colors.muted,
    fontSize: 13,
    textAlign: "center",
    marginTop: 4,
    marginBottom: 24,
  },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 18,
    padding: 18,
  },
  toggle: {
    flexDirection: "row",
    backgroundColor: colors.elevated,
    borderRadius: 10,
    padding: 3,
    marginBottom: 18,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: "center",
  },
  toggleActive: { backgroundColor: colors.primary },
  toggleText: { color: colors.muted, fontSize: 13, fontWeight: "600" },
  title: { color: colors.fg, fontSize: 20, fontWeight: "700" },
  subtitle: { color: colors.muted, fontSize: 13, marginTop: 2, marginBottom: 14 },
  label: { color: colors.muted, fontSize: 12, marginTop: 10, marginBottom: 5 },
  input: {
    backgroundColor: colors.bg,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.fg,
    fontSize: 14,
  },
  error: { color: colors.bad, fontSize: 12, marginTop: 10 },
  submit: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
    marginTop: 16,
  },
  submitText: { color: "#fff", fontSize: 14, fontWeight: "700" },
  devBtn: {
    borderColor: "rgba(96,165,250,0.4)",
    borderWidth: 1,
    backgroundColor: "rgba(37,99,235,0.12)",
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: "center",
    marginTop: 10,
  },
  devText: { color: colors.accent, fontSize: 13, fontWeight: "600" },
  serverToggle: { marginTop: 12, alignItems: "center" },
  serverToggleText: { color: colors.muted, fontSize: 11, textDecorationLine: "underline" },
  serverHint: { color: colors.muted, fontSize: 10, marginTop: 5 },
  serverSave: {
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 9,
    paddingVertical: 8,
    alignItems: "center",
    marginTop: 8,
  },
  serverSaveText: { color: colors.fg, fontSize: 12, fontWeight: "600" },
  note: {
    color: colors.muted,
    fontSize: 11,
    textAlign: "center",
    marginTop: 18,
  },
});
