import * as Haptics from 'expo-haptics';
import React from 'react';
import { Pressable, StyleSheet, Text, TextInput, TextInputProps, View, ViewStyle } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { fmt } from './format';
import { radius, space, Theme, useTheme } from './theme';

export const tap = () => Haptics.selectionAsync().catch(() => {});

export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  const t = useTheme();
  return <View style={[{ backgroundColor: t.surface, borderRadius: radius.card, padding: space.l, gap: space.m }, style]}>{children}</View>;
}

export function H1({ children }: { children: React.ReactNode }) {
  const t = useTheme();
  return <Text style={{ color: t.ink, fontSize: 28, fontWeight: '800', letterSpacing: -0.5 }}>{children}</Text>;
}

export function H2({ children, style }: { children: React.ReactNode; style?: object }) {
  const t = useTheme();
  return <Text style={[{ color: t.ink, fontSize: 18, fontWeight: '700' }, style]}>{children}</Text>;
}

export function Muted({ children, style, numberOfLines }: { children: React.ReactNode; style?: object; numberOfLines?: number }) {
  const t = useTheme();
  return (
    <Text numberOfLines={numberOfLines} style={[{ color: t.muted, fontSize: 14, lineHeight: 19 }, style]}>
      {children}
    </Text>
  );
}

type BtnProps = { title: string; onPress: () => void; kind?: 'primary' | 'soft' | 'danger'; icon?: IconName; disabled?: boolean; style?: ViewStyle };

export function Button({ title, onPress, kind = 'primary', icon, disabled, style }: BtnProps) {
  const t = useTheme();
  const bg = kind === 'primary' ? t.accent : kind === 'danger' ? 'transparent' : t.accent2;
  const fg = kind === 'primary' ? t.accentInk : kind === 'danger' ? t.danger : t.accent;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [
        { backgroundColor: bg, minHeight: 52, borderRadius: radius.field, paddingHorizontal: space.l, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s },
        kind === 'danger' && { borderWidth: 1, borderColor: t.line },
        { opacity: disabled ? 0.45 : pressed ? 0.8 : 1 },
        style,
      ]}
    >
      {icon && <Icon name={icon} color={fg} size={20} />}
      <Text style={{ color: fg, fontSize: 16, fontWeight: '700' }}>{title}</Text>
    </Pressable>
  );
}

export function Chip({ title, on, onPress }: { title: string; on?: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!on }}
      onPress={() => {
        tap();
        onPress();
      }}
      style={{ paddingHorizontal: 14, minHeight: 38, justifyContent: 'center', borderRadius: radius.chip, backgroundColor: on ? t.accent : t.surface2, borderWidth: 1, borderColor: on ? t.accent : t.line }}
    >
      <Text style={{ color: on ? t.accentInk : t.ink, fontSize: 14.5, fontWeight: '600' }}>{title}</Text>
    </Pressable>
  );
}

export function Chips({ children }: { children: React.ReactNode }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>{children}</View>;
}

export function Field({ label, suffix, style, ...rest }: TextInputProps & { label: string; suffix?: string }) {
  const t = useTheme();
  return (
    <View style={[{ gap: 6, flex: 1 }, style as object]}>
      <Text style={{ color: t.muted, fontSize: 13, fontWeight: '600' }}>{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: t.surface2, borderRadius: radius.field, borderWidth: 1, borderColor: t.line, paddingHorizontal: 14 }}>
        <TextInput accessibilityLabel={label} placeholderTextColor={t.muted + '88'} style={{ flex: 1, color: t.ink, fontSize: 17, minHeight: 50 }} {...rest} />
        {suffix ? <Text style={{ color: t.muted, fontSize: 15 }}>{suffix}</Text> : null}
      </View>
    </View>
  );
}

export function Row({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[{ flexDirection: 'row', gap: space.m }, style]}>{children}</View>;
}

// Кольцо: съедено из нормы
export function Ring({ value, max, size = 132, stroke = 14, color, children }: { value: number; max: number; size?: number; stroke?: number; color?: string; children?: React.ReactNode }) {
  const t = useTheme();
  const r = (size - stroke) / 2;
  const len = 2 * Math.PI * r;
  const share = max > 0 ? Math.min(value / max, 1) : 0;
  const over = value > max && max > 0;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={t.surface2} strokeWidth={stroke} fill="none" />
        {share > 0 && <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={over ? t.danger : color || t.accent}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${len * share} ${len}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />}
      </Svg>
      {children}
    </View>
  );
}

// Полоска белков, жиров или углеводов
export function MacroBar({ label, value, max, color }: { label: string; value: number; max: number; color: string }) {
  const t = useTheme();
  const share = max > 0 ? Math.min(value / max, 1) : 0;
  return (
    <View style={{ flex: 1, gap: 6 }}>
      <Text style={{ color: t.muted, fontSize: 13, fontWeight: '600' }}>{label}</Text>
      <View style={{ height: 8, borderRadius: 4, backgroundColor: t.surface2, overflow: 'hidden' }}>
        <View style={{ width: `${share * 100}%`, height: 8, borderRadius: 4, backgroundColor: value > max * 1.1 ? t.danger : color }} />
      </View>
      <Text style={{ color: t.ink, fontSize: 14, fontWeight: '700' }}>
        {fmt(value)} <Text style={{ color: t.muted, fontWeight: '500' }}>/ {fmt(max)} г</Text>
      </Text>
    </View>
  );
}

export function Macros({ p, f, c, style }: { p: number; f: number; c: number; style?: object }) {
  const t = useTheme();
  return (
    <Text style={[{ color: t.muted, fontSize: 13.5 }, style]}>
      <Text style={{ color: t.prot, fontWeight: '700' }}>Б</Text> {fmt(p, 1)}  <Text style={{ color: t.fat, fontWeight: '700' }}>Ж</Text> {fmt(f, 1)}  <Text style={{ color: t.carb, fontWeight: '700' }}>У</Text> {fmt(c, 1)}
    </Text>
  );
}

// Иконки линиями, чтобы не тянуть шрифт иконок
export type IconName = 'book' | 'search' | 'user' | 'plus' | 'left' | 'right' | 'scan' | 'close' | 'trash' | 'edit' | 'check' | 'flash' | 'pot' | 'tag';

const PATHS: Record<IconName, string> = {
  book: 'M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2zM4 21V5M8 7h6',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-4.5-4.5',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  plus: 'M12 5v14M5 12h14',
  left: 'M15 18l-6-6 6-6',
  right: 'M9 18l6-6-6-6',
  scan: 'M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M7 12h10',
  close: 'M6 6l12 12M18 6L6 18',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  edit: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
  check: 'M5 12l5 5 9-10',
  flash: 'M13 3L5 14h6l-1 7 8-11h-6z',
  pot: 'M4 10h16v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM2 10h2M20 10h2M9 6c0-1 1-1 1-2M14 6c0-1 1-1 1-2',
  tag: 'M3 12V4h8l10 10-8 8zM7.5 8.5h.01',
};

export function Icon({ name, size = 24, color }: { name: IconName; size?: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d={PATHS[name]} stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function IconButton({ name, onPress, label, color, bg }: { name: IconName; onPress: () => void; label: string; color?: string; bg?: string }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: bg || t.surface2, opacity: pressed ? 0.7 : 1 })}
    >
      <Icon name={name} color={color || t.ink} size={22} />
    </Pressable>
  );
}

export function useStyles<T>(make: (t: Theme) => T): T {
  const t = useTheme();
  return React.useMemo(() => make(t), [t, make]);
}
