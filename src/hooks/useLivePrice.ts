import { useEffect, useRef, useState } from "react";

export function useLivePrice(symbol: string) {
  const [price, setPrice] = useState<number | null>(null);
  const [changePct, setChangePct] = useState<number | null>(null);
  const [connected, setConnected] = useState(false);
  const priceRef = useRef<number | null>(null);

  useEffect(() => {
    let ws: WebSocket | null = null;
    let reconnect: ReturnType<typeof setTimeout> | null = null;
    let closed = false;
    const connect = () => {
      try {
        ws = new WebSocket(
          `wss://stream.binance.com:9443/ws/${symbol.toLowerCase()}@ticker`,
        );
      } catch {
        return;
      }
      ws.onopen = () => setConnected(true);
      ws.onmessage = (e) => {
        try {
          const t = JSON.parse(e.data);
          const p = parseFloat(t.c);
          const c = parseFloat(t.P);
          if (Number.isFinite(p)) {
            priceRef.current = p;
            setPrice(p);
          }
          if (Number.isFinite(c)) setChangePct(c);
        } catch {}
      };
      ws.onclose = () => {
        setConnected(false);
        if (!closed) reconnect = setTimeout(connect, 3000);
      };
      ws.onerror = () => ws?.close();
    };

    connect();
    return () => {
      closed = true;
      if (reconnect) clearTimeout(reconnect);
      ws?.close();
    };
  }, [symbol]);

  return { price, changePct, connected };
}
