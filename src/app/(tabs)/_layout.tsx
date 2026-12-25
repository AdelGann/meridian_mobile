import React from "react";
import { Tabs } from "expo-router";
import Svg, { Circle, Line, Rect } from "react-native-svg";
import { colors } from "@/theme";

function TabIcon({
  name,
  color,
}: {
  name: "screener" | "news" | "account";
  color: string;
}) {
  if (name === "screener") {
    return (
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
        <Rect x={3} y={5} width={18} height={3} rx={1} fill={color} />
        <Rect x={3} y={10.5} width={13} height={3} rx={1} fill={color} />
        <Rect x={3} y={16} width={8} height={3} rx={1} fill={color} />
      </Svg>
    );
  }
  if (name === "news") {
    return (
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
        <Rect
          x={3}
          y={4}
          width={18}
          height={16}
          rx={2}
          stroke={color}
          strokeWidth={1.6}
        />
        <Line x1={7} y1={8.5} x2={17} y2={8.5} stroke={color} strokeWidth={1.6} />
        <Line x1={7} y1={12} x2={17} y2={12} stroke={color} strokeWidth={1.6} />
        <Line x1={7} y1={15.5} x2={13} y2={15.5} stroke={color} strokeWidth={1.6} />
      </Svg>
    );
  }
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={8} r={3.5} stroke={color} strokeWidth={1.6} />
      <Line
        x1={4.5}
        y1={19.5}
        x2={19.5}
        y2={19.5}
        stroke={color}
        strokeWidth={1.6}
        strokeLinecap="round"
      />
      <Line
        x1={12}
        y1={12}
        x2={12}
        y2={19.5}
        stroke={color}
        strokeWidth={1.6}
      />
    </Svg>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.fg,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.line,
        },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.muted,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Screener",
          tabBarIcon: ({ color }) => <TabIcon name="screener" color={typeof color === "string" ? color : colors.muted} />,
        }}
      />
      <Tabs.Screen
        name="news"
        options={{
          title: "Noticias",
          tabBarIcon: ({ color }) => <TabIcon name="news" color={typeof color === "string" ? color : colors.muted} />,
        }}
      />
      <Tabs.Screen
        name="account"
        options={{
          title: "Cuenta",
          tabBarIcon: ({ color }) => <TabIcon name="account" color={typeof color === "string" ? color : colors.muted} />,
        }}
      />
    </Tabs>
  );
}
