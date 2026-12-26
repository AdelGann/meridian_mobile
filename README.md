# Meridian Mobile (React Native + Expo)

App móvil de **Meridian** (Expo SDK 58, React Native, TypeScript, Expo Router).
Consume el mismo backend FastAPI de `../quant-engine`.

## Funcionalidades

- **Login / Registro** con email y contraseña + botón **Dev · Entrar como admin** (si `APP_ENV != production`; en dev: `admin@meridian.dev` / `admin123`).
- **Screener**: watchlist con score en tiempo real (WebSocket `/ws/screener?interval=...`) y pestaña **Mercado** con buscador de activos.
- **Detalle** (`/detail/[symbol]`):
  - precio en vivo (WebSocket de Binance) + cambio 24h,
  - timeframe selector (1m … 1w),
  - desglose del Score (Tendencia, Soporte, RSI, Volumen con 1 decimal), métricas y ETA,
  - gráfico de velas en SVG (velas, EMA50/EMA200, soporte, volumen omitido por simplicidad),
  - **Predicter — rango probable**: velas bajas/altas más probables para invertir (p50 + rango p25–p75 + %), potencial compra→venta y probabilidad de vela alcista/bajista; refresco automático según la temporalidad (1m → 5 s, 5m → 10 s, 1h → 1 min, 1d → 5 min, 1w → 15 min) con precio en vivo,
  - noticias del activo.
- **Noticias**: titulares reales con sentimiento (CoinTelegraph / Decrypt / CryptoSlate).
- **Cuenta**: usuario, URL de API y cerrar sesión.

## Configuración de la API

La app resuelve la URL del backend así:

1. La URL guardada desde la app (pantalla **Login → Servidor** o **Cuenta → Conexión al backend**), si existe.
2. `EXPO_PUBLIC_API_URL` si está definida al compilar/correr.
3. `http://10.0.2.2:8000` en **emulador Android** (es el `localhost` del host).
4. `http://localhost:8000` en iOS / web.

El backend debe escuchar en `0.0.0.0`:

```bash
cd ../quant-engine
.venv/bin/uvicorn src.main:app --host 0.0.0.0 --port 8000 --reload --reload-dir src
```

- **Emulador Android**: no hace falta configurar nada (usa `10.0.2.2`).
- **Dispositivo físico (APK o Expo Go)**: en la pantalla de login tocá **"Servidor: …"** y poné `http://<IP-LAN-de-tu-PC>:8000` (misma WiFi; ej. `http://192.168.0.185:8000`). También se puede cambiar luego en **Cuenta**; al guardar se cierra la sesión para reconectar.
- En Expo Go también sirve `EXPO_PUBLIC_API_URL=http://192.168.X.X:8000 npx expo start`.

## Gráfico, operar y precisión (v1.0.0 release)

- **Gráfico completo** en el detalle: 90 velas con scroll horizontal, volumen, ejes de precio/tiempo, EMA50/EMA200, líneas de soporte/resistencia, precio en vivo y refresco silencioso de velas/score cada 60 s.
- **Paper trading en el detalle** (`Operar · Paper`): comprar por monto USD, vender cantidad o Máx, posición con entrada y P&L en vivo, historial de órdenes y saldo inicial virtual de $10,000; se guarda en `AsyncStorage` (`meridian:paper`).
- **Medidores cortos y precisos**: etiquetas y pistas del Score/Predictor acortadas (RSI, Sobre soporte, rango p25–p75, Alcista/Bajista, objetivo en duración → precio).
- **Cálculos de soportes/resistencias** (backend): pivote `k` por timeframe (`1d/1w → 2`, `1h/4h → 3`, `15m/30m → 4`, `1m/5m → 5`) y umbral de clustering adaptativo `0.8 × ATR%` (clamp 0.3%–5%). Evita niveles fragmentados o antiguos en 1D (ej. BTC 1D usa soporte ~45,058 con 2 toques).

## Producción (release)

- **API por defecto en release**: `https://meridian-api.adelgann.dev` (en desarrollo/Expo Go sigue usando `10.0.2.2`/`localhost`, y se puede sobrescribir en Login → Servidor o Cuenta).
- **Dev-login oculto en release** (solo `__DEV__`); el backend de producción además lo tiene deshabilitado (`APP_ENV=production`).
- **Web de producción**: `https://meridian.adelgann.dev` · **API**: `https://meridian-api.adelgann.dev`.
- **Íconos de marca** generados en `assets/` (fondo `#0b0b10` + logo azul).
- **Firma release** con keystore propio en `credentials/` (no versionado):
  - `credentials/meridian-release.keystore` · alias `meridian` · DN `CN=Meridian, OU=Mobile, O=Adelgann, L=Caracas, ST=Distrito Capital, C=VE`
  - `credentials/keystore.properties` (passwords). **Guardá un backup de ambos**: para actualizar la app en Play Store hay que firmar con la misma key.
- **Build reproducible**:
  ```bash
  export ANDROID_HOME="$HOME/Android/Sdk"
  export JAVA_HOME="$HOME/.jdks/jdk-17.0.12+7"
  cd mobile
  ./scripts/build-android-production.sh
  ```
  Hace `expo prebuild --clean`, inyecta la firma release en `android/app/build.gradle` y compila `assembleRelease` + `bundleRelease`.
- **Salidas** en `dist/` (ignorado por git):
  - `dist/meridian-1.0.0-release.apk` (~46 MB) — instalar directo / distribución fuera de Play Store.
  - `dist/meridian-1.0.0-release.aab` (~32 MB) — subir a Google Play Console.
- Verificado: APK/AAB firmados por `CN=Meridian` (V2), ABIs `arm64-v8a` + `x86_64`, bundle con `https://meridian-api.adelgann.dev`.

## APK para test

APK release generado en **`dist/meridian-1.0.0-test.apk`** (46 MB, package `com.meridian.app`, minSdk 24, targetSdk 36, ABIs `arm64-v8a` y `x86_64`, firmado con keystore debug para pruebas, `usesCleartextTraffic=true` para HTTP local).

```bash
adb install -r dist/meridian-1.0.0-test.apk
```

- **Emulador**: usa por defecto `http://10.0.2.2:8000`.
- **Teléfono físico**: en login abrí **"Servidor: …"** → `http://IP-LAN:8000` → Guardar servidor.
- **Login dev**: botón "Dev · Entrar como admin" (`admin@meridian.dev` / `admin123`).

Recompilar el APK localmente:

```bash
export ANDROID_HOME="$HOME/Android/Sdk"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
export JAVA_HOME="$HOME/.jdks/jdk-17.0.12+7"   # requiere JDK con javac (no el JRE del sistema)
cd android && ./gradlew assembleRelease
# salida: android/app/build/outputs/apk/release/app-release.apk
```

> En esta máquina el emulador no terminó de bootear (sin aceleración estable), por lo que el APK no se pudo abrir en un dispositivo aquí; el bundle, typecheck, lint y el build de release sí completaron.

## Correr la app

```bash
cd mobile
npm install          # si es la primera vez (el proyecto ya trae .npmrc con legacy-peer-deps)
npx expo start       # escaneá el QR con Expo Go o presioná "a" para Android
```

Otros comandos:

```bash
npm run android
npm run ios          # requiere macOS
npm run web          # requiere react-native-web + react-dom (ya instalados)
```

## Verificación / calidad

```bash
npx @expo/agent-cli typecheck   # tipos
npx @expo/agent-cli lint        # eslint (eslint-config-expo)
npx expo export --platform android --output-dir /tmp/expo-export   # bundle JS
npx @expo/agent-cli smoke --android                                # requiere emulador encendido
```

> En esta máquina el SDK está en `~/Android/Sdk`; si el CLI no encuentra el emulador:
> `export ANDROID_HOME="$HOME/Android/Sdk" ANDROID_SDK_ROOT="$HOME/Android/Sdk"`
> y agregá `$ANDROID_HOME/emulator` y `$ANDROID_HOME/platform-tools` al `PATH`.

## Estructura

```
mobile/
├── app.json                      # Expo config (scheme meridian, plugins expo-router)
├── src/
│   ├── app/                      # rutas (Expo Router)
│   │   ├── _layout.tsx           # AuthProvider + Stack con rutas protegidas
│   │   ├── login.tsx
│   │   ├── (tabs)/
│   │   │   ├── _layout.tsx       # Tabs: Screener / Noticias / Cuenta
│   │   │   ├── index.tsx         # Screener
│   │   │   ├── news.tsx
│   │   │   └── account.tsx
│   │   └── detail/[symbol].tsx   # Detalle + gráfico + Predicter
│   ├── api.ts                    # cliente HTTP + tipos
│   ├── auth.tsx                  # AuthContext (AsyncStorage)
│   ├── theme.ts                  # colores
│   ├── format.ts                 # formatos + intervalos + refresco por temporalidad
│   ├── scoreLogic.ts             # desglose, métricas y ETA
│   ├── components/
│   │   ├── CandlestickChart.tsx  # gráfico SVG (react-native-svg)
│   │   └── Predictor.tsx         # rango probable (bootstrap Monte Carlo)
│   └── hooks/
│       ├── useScreenerSocket.ts  # WS del screener
│       └── useLivePrice.ts       # WS ticker de Binance
```

## Notas

- **Google OAuth**: el backend redirige a la web (`FRONTEND_URL/auth/callback`). En móvil quedó login normal + dev login; para Google nativo se puede sumar `expo-auth-session` apuntando al mismo backend.
- El Predicter usa el endpoint `/api/v1/quant/predict/{symbol}/auto?interval=...&live_price=...` (bootstrap histórico Monte Carlo, 2000 rutas).
- No es asesoría financiera.
