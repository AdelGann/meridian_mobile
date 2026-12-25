import React, { useState } from "react";
import { View, Text, StyleSheet, type LayoutChangeEvent } from "react-native";
import Svg, { Line, Rect, Polyline, Text as SvgText } from "react-native-svg";
import { colors } from "@/theme";
import { fmtPrice } from "@/format";

export type ChartCandle = {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
};

export type LinePoint = { time: number; value: number };

const VISIBLE = 45;

export default function CandlestickChart({
  data,
  support,
  ema50 = [],
  ema200 = [],
  livePrice,
  height = 230,
}: {
  data: ChartCandle[];
  support?: number;
  ema50?: LinePoint[];
  ema200?: LinePoint[];
  livePrice?: number | null;
  height?: number;
}) {
  const [width, setWidth] = useState(0);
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
    ...(support != null ? [support] : []),
  ];
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (min === max) {
    min -= 1;
    max += 1;
  }
  const pad = (max - min) * 0.05;
  min -= pad;
  max += pad;

  const padLeft = 6;
  const padRight = 52;
  const padTop = 10;
  const padBottom = 16;
  const plotW = Math.max(1, width - padLeft - padRight);
  const plotH = height - padTop - padBottom;
  const y = (v: number) => padTop + ((max - v) / (max - min)) * plotH;
  const step = plotW / Math.max(1, visible.length);
  const x = (i: number) => padLeft + (i + 0.5) * step;
  const bw = Math.max(2, Math.min(10, step * 0.62));

  const timeIndex = new Map<number, number>();
  visible.forEach((c, i) => timeIndex.set(c.time, i));
  const points = (pts: LinePoint[]) =>
    pts
      .filter((p) => timeIndex.has(p.time))
      .map((p) => `${x(timeIndex.get(p.time)!)} ${y(p.value)}`)
      .join(" ");

  return (
    <View onLayout={onLayout} style={{ height }}>
      {width > 0 && (
        <Svg width={width} height={height}>
          {[0.25, 0.5, 0.75].map((f) => (
            <Line
              key={f}
              x1={padLeft}
              x2={width - padRight}
              y1={padTop + plotH * f}
              y2={padTop + plotH * f}
              stroke={colors.line}
              strokeWidth={1}
            />
          ))}

          {support != null && (
            <>
              <Line
                x1={padLeft}
                x2={width - padRight}
                y1={y(support)}
                y2={y(support)}
                stroke={colors.good}
                strokeWidth={1}
                strokeDasharray="4 4"
              />
              <SvgText
                x={width - padRight + 4}
                y={y(support) + 3}
                fill={colors.good}
                fontSize={8}
              >
                soporte
              </SvgText>
            </>
          )}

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

          <SvgText
            x={width - padRight + 4}
            y={padTop + 8}
            fill={colors.muted}
            fontSize={8}
          >
            {fmtPrice(max)}
          </SvgText>
          <SvgText
            x={width - padRight + 4}
            y={height - padBottom}
            fill={colors.muted}
            fontSize={8}
          >
            {fmtPrice(min)}
          </SvgText>
        </Svg>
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
