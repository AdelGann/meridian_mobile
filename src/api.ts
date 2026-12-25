import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

const PROD_URL = "https://meridian-api.adelgann.dev";
const devFallback =
  Platform.OS === "android" ? "http://10.0.2.2:8000" : "http://localhost:8000";
const defaultUrl =
  process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, "") ||
  (__DEV__ ? devFallback : PROD_URL);

let apiUrl = defaultUrl;

export function getApiUrl() {
  return apiUrl;
}

export function getWsUrl() {
  return apiUrl.replace(/^http/, "ws");
}

export function getDefaultApiUrl() {
  return defaultUrl;
}

export async function loadApiOverride(): Promise<void> {
  try {
    const v = await AsyncStorage.getItem("meridian:apiUrl");
    if (v && /^https?:\/\//.test(v)) apiUrl = v.replace(/\/$/, "");
  } catch {}
}

export async function setApiOverride(url: string | null): Promise<void> {
  if (url && /^https?:\/\//.test(url)) {
    apiUrl = url.trim().replace(/\/$/, "");
    await AsyncStorage.setItem("meridian:apiUrl", apiUrl);
  } else {
    apiUrl = defaultUrl;
    await AsyncStorage.removeItem("meridian:apiUrl");
  }
}

// ------------------------------------------------------------------ tipos
export type AuthUser = {
  id: number;
  email: string;
  name: string;
  avatarUrl?: string | null;
  role?: string;
};

export type AuthResponse = {
  access_token: string;
  token_type: string;
  user: AuthUser;
};

export type AuthConfig = {
  google_enabled: boolean;
  dev_login_enabled?: boolean;
  dev_admin_email?: string | null;
};

export type Ticker = {
  symbol: string;
  baseAsset: string;
  price: number;
  change_24h: number;
  quoteVolume: number;
};

export type Score = {
  symbol: string;
  price?: number | null;
  change_24h?: number | null;
  score: number;
  rsi: number;
  ema200: number;
  ema_state?: string | null;
  support?: number | null;
  dist_support?: number | null;
  support_touches?: number | null;
  resistance?: number | null;
  dist_resistance?: number | null;
  resistance_touches?: number | null;
  rsi_divergence?: boolean | null;
  macd_hist?: number | null;
  bb_upper?: number | null;
  bb_middle?: number | null;
  bb_lower?: number | null;
  action: "BUY" | "WAIT" | string;
  error?: string | null;
  trend_score?: number | null;
  support_score?: number | null;
  rsi_score?: number | null;
  volume_score?: number | null;
  eta_candles?: number | null;
  eta_hours?: number | null;
  eta_target?: number | null;
};

export type Candle = {
  symbol: string;
  interval: string;
  openTime: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
};

export type SeriesPoint = {
  openTime: string;
  ema50?: number | null;
  ema200?: number | null;
};

export type IndicatorSeries = {
  symbol: string;
  interval: string;
  points: SeriesPoint[];
  error?: string | null;
};

export type HorizonSide = {
  prob_touch?: number | null;
  prob_close?: number | null;
  prob_first?: number | null;
};

export type ReachedQuantiles = {
  p25: number;
  p50: number;
  p75: number;
};

export type HorizonPrediction = {
  key: string;
  label: string;
  hours?: number | null;
  base?: string | null;
  steps?: number | null;
  n_candles?: number | null;
  range_low?: number | null;
  range_high?: number | null;
  max_reached?: ReachedQuantiles | null;
  min_reached?: ReachedQuantiles | null;
  close_above?: number | null;
  close_below?: number | null;
  up?: HorizonSide | null;
  down?: HorizonSide | null;
  prob_none?: number | null;
};

export type AutoPrediction = {
  symbol: string;
  interval?: string | null;
  price?: number | null;
  sigma?: number | null;
  sigma_hour?: number | null;
  horizons?: HorizonPrediction[] | null;
  paths?: number | null;
  method?: string | null;
  error?: string | null;
};

export type NewsArticle = {
  title: string;
  source: string;
  url: string;
  published_at: string;
  sentiment: "positivo" | "negativo" | "neutral";
  score: number;
  tag: string;
};

export const SYMBOL_NAMES: Record<string, string> = {
  BTCUSDT: "Bitcoin",
  ETHUSDT: "Ethereum",
  SOLUSDT: "Solana",
  LINKUSDT: "Chainlink",
  AVAXUSDT: "Avalanche",
  BNBUSDT: "BNB",
};

// ------------------------------------------------------------------ helpers
async function errorDetail(res: Response): Promise<string> {
  let detail = `HTTP ${res.status}`;
  try {
    const body = await res.json();
    if (typeof body?.detail === "string") detail = body.detail;
    else if (Array.isArray(body?.detail) && body.detail[0]?.msg)
      detail = body.detail[0].msg;
  } catch {}
  return detail;
}

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${getApiUrl()}/api/v1${path}`, { cache: "no-store" });
  if (!res.ok) throw new Error(await errorDetail(res));
  return res.json();
}

// ------------------------------------------------------------------ auth
export async function getAuthConfig(): Promise<AuthConfig> {
  try {
    return await getJson<AuthConfig>("/auth/config");
  } catch {
    return { google_enabled: false };
  }
}

export async function registerUser(data: {
  name: string;
  email: string;
  password: string;
}): Promise<AuthResponse> {
  const res = await fetch(`${getApiUrl()}/api/v1/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error(await errorDetail(res));
  return res.json();
}

export async function loginUser(data: {
  email: string;
  password: string;
}): Promise<AuthResponse> {
  const res = await fetch(`${getApiUrl()}/api/v1/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error(await errorDetail(res));
  return res.json();
}

export async function devLogin(): Promise<AuthResponse> {
  const res = await fetch(`${getApiUrl()}/api/v1/auth/dev-login`, {
    method: "POST",
  });
  if (!res.ok) throw new Error(await errorDetail(res));
  return res.json();
}

export async function getMe(token: string): Promise<AuthUser> {
  const res = await fetch(`${getApiUrl()}/api/v1/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(await errorDetail(res));
  return res.json();
}

// ------------------------------------------------------------------ market / quant
export function getTickers(): Promise<Ticker[]> {
  return getJson<Ticker[]>("/market/tickers");
}

export function getScore(symbol: string, interval = "1d"): Promise<Score> {
  return getJson<Score>(`/quant/score/${symbol}?interval=${interval}`);
}

export function getCandles(
  symbol: string,
  interval = "1d",
  limit = 300,
): Promise<Candle[]> {
  return getJson<Candle[]>(
    `/market/candles?symbol=${symbol}&interval=${interval}&limit=${limit}`,
  );
}

export async function refreshCandles(
  symbol: string,
  interval = "1d",
  limit = 500,
): Promise<void> {
  try {
    await fetch(`${getApiUrl()}/api/v1/market/candles/fetch`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ symbol, interval, limit }),
    });
  } catch {}
}

export function getSeries(
  symbol: string,
  interval = "1d",
  limit = 300,
): Promise<IndicatorSeries> {
  return getJson<IndicatorSeries>(
    `/quant/series/${symbol}?interval=${interval}&limit=${limit}`,
  );
}

export async function predictAuto(
  symbol: string,
  interval: string,
  livePrice?: number | null,
): Promise<AutoPrediction> {
  const qs = new URLSearchParams({ interval });
  if (livePrice != null && livePrice > 0) qs.set("live_price", String(livePrice));
  const res = await fetch(
    `${getApiUrl()}/api/v1/quant/predict/${symbol}/auto?${qs}`,
    { cache: "no-store" },
  );
  if (!res.ok) throw new Error(await errorDetail(res));
  const data: AutoPrediction = await res.json();
  if (data.error) throw new Error(data.error);
  return data;
}

export function getNews(symbol?: string, limit = 60): Promise<NewsArticle[]> {
  const qs = new URLSearchParams({ limit: String(limit) });
  if (symbol) qs.set("symbol", symbol);
  return getJson<NewsArticle[]>(`/ml/news?${qs}`);
}
