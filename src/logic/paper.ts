import AsyncStorage from "@react-native-async-storage/async-storage";

export const INITIAL_BALANCE = 10000;

export type PaperPosition = {
  id: string;
  symbol: string;
  quantity: number;
  entryPrice: number;
};

export type PaperOrder = {
  id: string;
  symbol: string;
  side: "buy" | "sell";
  type: "market";
  price: number;
  quantity: number;
  createdAt: string;
  status: "filled";
};

export type PaperAccount = {
  balance: number;
  positions: PaperPosition[];
  orders: PaperOrder[];
};

const KEY = "meridian:paper";

function uid() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function makeOrder(
  side: "buy" | "sell",
  symbol: string,
  price: number,
  quantity: number,
): PaperOrder {
  return {
    id: uid(),
    symbol,
    side,
    type: "market",
    price,
    quantity,
    createdAt: new Date().toISOString(),
    status: "filled",
  };
}

export async function loadPaper(): Promise<PaperAccount> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        balance: typeof p?.balance === "number" ? p.balance : INITIAL_BALANCE,
        positions: Array.isArray(p?.positions) ? p.positions : [],
        orders: Array.isArray(p?.orders) ? p.orders : [],
      };
    }
  } catch {}
  return { balance: INITIAL_BALANCE, positions: [], orders: [] };
}

export async function savePaper(account: PaperAccount): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(account));
  } catch {}
}

export function holdingsOf(account: PaperAccount, symbol: string): number {
  return account.positions
    .filter((p) => p.symbol === symbol)
    .reduce((sum, p) => sum + p.quantity, 0);
}

export function avgEntry(account: PaperAccount, symbol: string): number | null {
  const ps = account.positions.filter(
    (p) => p.symbol === symbol && p.quantity > 0,
  );
  const qty = ps.reduce((sum, p) => sum + p.quantity, 0);
  if (!qty) return null;
  return ps.reduce((sum, p) => sum + p.quantity * p.entryPrice, 0) / qty;
}

export function buyMarket(
  account: PaperAccount,
  symbol: string,
  amountUsd: number,
  price: number,
): { account: PaperAccount; error?: string } {
  if (!price || price <= 0) return { account, error: "Precio no disponible" };
  if (!amountUsd || amountUsd <= 0) return { account, error: "Monto inválido" };
  if (amountUsd > account.balance + 1e-9)
    return { account, error: "Saldo insuficiente" };

  const quantity = amountUsd / price;
  return {
    account: {
      balance: account.balance - amountUsd,
      positions: [
        ...account.positions,
        { id: uid(), symbol, quantity, entryPrice: price },
      ],
      orders: [makeOrder("buy", symbol, price, quantity), ...account.orders].slice(
        0,
        100,
      ),
    },
  };
}

export function sellMarket(
  account: PaperAccount,
  symbol: string,
  quantity: number,
  price: number,
): { account: PaperAccount; error?: string } {
  if (!price || price <= 0) return { account, error: "Precio no disponible" };
  const held = holdingsOf(account, symbol);
  if (!quantity || quantity <= 0)
    return { account, error: "Cantidad inválida" };
  if (quantity > held + 1e-9)
    return { account, error: "No tenés suficiente cantidad" };

  let remaining = quantity;
  const positions = account.positions
    .map((p) => {
      if (p.symbol !== symbol || remaining <= 0) return p;
      const sell = Math.min(p.quantity, remaining);
      remaining -= sell;
      return { ...p, quantity: p.quantity - sell };
    })
    .filter((p) => p.quantity > 1e-12);

  return {
    account: {
      balance: account.balance + quantity * price,
      positions,
      orders: [makeOrder("sell", symbol, price, quantity), ...account.orders].slice(
        0,
        100,
      ),
    },
  };
}
