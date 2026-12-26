import React, { useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  type LayoutChangeEvent,
} from "react-native";
import Svg, { Line, Rect, Polyline, Text as SvgText } from "react-native-svg";
import { colors } from "@/theme";

export type ChartCandle = {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
};

export type LinePoint = { time: number; value: number };

const VISIBLE = 90;
const MIN_STEP = 6.5;

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

function fmtAxisPrice(v: number) {
  const a = Math.abs(v);
  if (a >= 1000) return `${(v / 1000).toFixed(1)}k`;
  if (a >= 10) return v.toFixed(1);
  return v.toFixed(3);
}

function fmtTickTime(ts: number, interval: string) {
  const d = new Date(ts * 1000);
  if (interval === "1d" || interval === "1w") {
    return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}`;
  }
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

export default function CandlestickChart({
  data,
  interval = "1d",
  support,
  resistance,
  ema50 = [],
  ema200 = [],
  livePrice,
  height = 300,
}: {
  data: ChartCandle[];
  interval?: string;
  support?: number;
  resistance?: number;
  ema50?: LinePoint[];
  ema200?: LinePoint[];
  livePrice?: number | null;
  height?: number;
}) {
  const [width, setWidth] = useState(0);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const onLayout = (e: LayoutChangeEvent) =>
    setWidth(e.nativeEvent.layout.width);

  if (!data.length) {
    return (
      <View style={[styles.empty, { height }]} onLayout={onLayout}>
        <Text style={styles.emptyText}>Cargando velas…</Text>
      </View>
    );
  }

  const visible = data.slice(-VISIBLE).map((c, i, arr) =>
    i === arr.length - 1 && livePrice != null
      ? {
          ...c,
          high: Math.max(c.high, livePrice),
          low: Math.min(c.low, livePrice),
          close: livePrice,
        }
      : c,
  );
  const firstTime = visible[0].time;
  const ema50v = ema50.filter((p) => p.time >= firstTime);
  const ema200v = ema200.filter((p) => p.time >= firstTime);

  const values = [
    ...visible.map((c) => c.high),
    ...visible.map((c) => c.low),
    ...ema50v.map((p) => p.value),
    ...ema200v.map((p) => p.value),
  ];
  if (support != null) values.push(support);
  if (resistance != null) values.push(resistance);
  if (livePrice != null) values.push(livePrice);

  let min = Math.min(...values);
  let max = Math.max(...values);
  if (!Number.isFinite(min) || !Number.isFinite(max)) return null;
  if (min === max) {
    min -= 1;
    max += 1;
  }
  const rangePad = (max - min) * 0.05;
  min -= rangePad;
  max += rangePad;

  const padLeft = 6;
  const padRight = 46;
  const padTop = 8;
  const padBottom = 18;
  const volumeH = 42;
  const gap = 8;
  const priceH = Math.max(60, height - padTop - padBottom - volumeH - gap);
  const volTop = padTop + priceH + gap;

  const n = visible.length;
  const innerW = Math.max(1, width - padLeft - padRight);
  const step = Math.max(MIN_STEP, innerW / n);
  const plotW = step * n;
  const svgW = Math.max(width, padLeft + plotW + padRight);

  const y = (v: number) => padTop + ((max - v) / (max - min)) * priceH;
  const x = (i: number) => padLeft + (i + 0.5) * step;
  const bw = Math.max(2, Math.min(8, step * 0.62));

  const timeIndex = new Map<number, number>();
  visible.forEach((c, i) => timeIndex.set(c.time, i));
  const points = (pts: LinePoint[]) =>
    pts
      .filter((p) => timeIndex.has(p.time))
      .map((p) => `${x(timeIndex.get(p.time)!)} ${y(p.value)}`)
      .join(" ");

  const maxVol = Math.max(1, ...visible.map((c) => c.volume ?? 0));
  const tickIdx = Array.from(
    new Set([
      0,
      Math.floor((n - 1) / 3),
      Math.floor((2 * (n - 1)) / 3),
      n - 1,
    ]),
  );

  return (
    <View onLayout={onLayout} style={{ height }}>
      {width > 0 && (
        <ScrollView
          ref={scrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          onContentSizeChange={() =>
            scrollRef.current?.scrollToEnd({ animated: false })
          }
        >
          <Svg width={svgW} height={height}>
            {/* Grilla horizontal + precios */}
            {[0, 0.25, 0.5, 0.75, 1].map((f) => {
              const pv = max - (max - min) * f;
              const yy = padTop + priceH * f;
              return (
                <React.Fragment key={f}>
                  <Line
                    x1={padLeft}
                    x2={svgW - padRight}
                    y1={yy}
                    y2={yy}
                    stroke={colors.line}
                    strokeWidth={1}
                    strokeOpacity={0.6}
                  />
                  <SvgText
                    x={svgW - padRight + 4}
                    y={yy + 3}
                    fill={colors.muted}
                    fontSize={8}
                  >
                    {fmtAxisPrice(pv)}
                  </SvgText>
                </React.Fragment>
              );
            })}

            {/* Grilla vertical + tiempos */}
            {tickIdx.map((i) => (
              <React.Fragment key={`t-${i}`}>
                <Line
                  x1={x(i)}
                  x2={x(i)}
                  y1={padTop}
                  y2={padTop + priceH + gap + volumeH}
                  stroke={colors.line}
                  strokeWidth={1}
                  strokeOpacity={0.3}
                />
                <SvgText
                  x={x(i)}
                  y={height - 4}
                  fill={colors.muted}
                  fontSize={8}
                  textAnchor="middle"
                >
                  {fmtTickTime(visible[i].time, interval)}
                </SvgText>
              </React.Fragment>
            ))}

            {/* Volumen */}
            {visible.map((c, i) => {
              const up = c.close >= c.open;
              const v = c.volume ?? 0;
              const bh = (v / maxVol) * volumeH;
              return (
                <Rect
                  key={`v-${c.time}`}
                  x={x(i) - bw / 2}
                  y={volTop + volumeH - bh}
                  width={bw}
                  height={Math.max(0.5, bh)}
                  fill={up ? colors.good : colors.bad}
                  fillOpacity={0.45}
                />
              );
            })}

            {/* Soporte / Resistencia */}
            {support != null && (
              <>
                <Line
                  x1={padLeft}
                  x2={svgW - padRight}
                  y1={y(support)}
                  y2={y(support)}
                  stroke={colors.good}
                  strokeWidth={1}
                  strokeDasharray="4 4"
                />
                <SvgText
                  x={padLeft + 4}
                  y={y(support) - 3}
                  fill={colors.good}
                  fontSize={8}
                >
                  S {fmtAxisPrice(support)}
                </SvgText>
              </>
            )}
            {resistance != null && (
              <>
                <Line
                  x1={padLeft}
                  x2={svgW - padRight}
                  y1={y(resistance)}
                  y2={y(resistance)}
                  stroke={colors.bad}
                  strokeWidth={1}
                  strokeDasharray="4 4"
                />
                <SvgText
                  x={padLeft + 4}
                  y={y(resistance) - 3}
                  fill={colors.bad}
                  fontSize={8}
                >
                  R {fmtAxisPrice(resistance)}
                </SvgText>
              </>
            )}

            {/* Precio en vivo */}
            {livePrice != null && (
              <Line
                x1={padLeft}
                x2={svgW - padRight}
                y1={y(livePrice)}
                y2={y(livePrice)}
                stroke={colors.fg}
                strokeWidth={1}
                strokeOpacity={0.35}
                strokeDasharray="2 3"
              />
            )}

            {/* Velas */}
            {visible.map((c, i) => {
              const up = c.close >= c.open;
              const col = up ? colors.good : colors.bad;
              const bodyTop = y(Math.max(c.open, c.close));
              const bodyH = Math.max(1, Math.abs(y(c.open) - y(c.close)));
              return (
                <React.Fragment key={c.time}>
                  <Line
                    x1={x(i)}
                    x2={x(i)}
                    y1={y(c.high)}
                    y2={y(c.low)}
                    stroke={col}
                    strokeWidth={1}
                  />
                  <Rect
                    x={x(i) - bw / 2}
                    y={bodyTop}
                    width={bw}
                    height={bodyH}
                    fill={col}
                  />
                </React.Fragment>
              );
            })}

            {/* EMAs */}
            {ema50v.length > 1 && (
              <Polyline
                points={points(ema50v)}
                fill="none"
                stroke={colors.accent}
                strokeWidth={1.2}
              />
            )}
            {ema200v.length > 1 && (
              <Polyline
                points={points(ema200v)}
                fill="none"
                stroke={colors.warn}
                strokeWidth={1.2}
              />
            )}
          </Svg>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  empty: {
    alignItems: "center",
    justifyContent: "center",
  },
  emptyText: {
    color: colors.muted,
    fontSize: 13,
  },
});
