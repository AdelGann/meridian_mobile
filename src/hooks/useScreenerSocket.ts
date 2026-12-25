import { useEffect, useRef, useState } from "react";
import { getWsUrl, type Score } from "@/api";

export function useScreenerSocket(
  interval: string,
  onScores: (scores: Score[]) => void,
) {
  const [connected, setConnected] = useState(false);
  const cbRef = useRef(onScores);
  const url = `${getWsUrl()}/api/v1/ws/screener?interval=${interval}`;

  useEffect(() => {
    cbRef.current = onScores;
  }, [onScores]);

  useEffect(() => {
    let ws: WebSocket | null = null;
    let reconnect: ReturnType<typeof setTimeout> | null = null;
    let closed = false;

    const connect = () => {
      try {
        ws = new WebSocket(url);
      } catch {
        return;
      }
      ws.onopen = () => setConnected(true);
      ws.onmessage = (e) => {
        try {
          const payload = JSON.parse(e.data);
          let scores: Score[] = [];
          if (Array.isArray(payload)) scores = payload;
          else if (payload?.data && Array.isArray(payload.data)) scores = payload.data;
          else if (payload?.symbol) scores = [payload];
          if (scores.length) cbRef.current(scores);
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
  }, [url]);

  return connected;
}
