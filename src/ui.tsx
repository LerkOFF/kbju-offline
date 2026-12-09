import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useId, useState } from 'react';
import { Pressable, PressableProps, StyleProp, StyleSheet, TextInputProps, View, ViewStyle } from 'react-native';
import ReanimatedSwipeable, { SwipeDirection } from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, { Easing, SharedValue, useAnimatedProps, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient as SvgGradient, Path, Stop } from 'react-native-svg';
import { fmt } from './format';
import { Text, TextInput } from './text';
import { radius, shadow, space, Theme, useTheme } from './theme';

export const tap = () => Haptics.selectionAsync().catch(() => {});
export const bump = () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
export const done = () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

// Нажимаемое с мягким «вдавливанием»
export function Press({ style, children, onPressIn, onPressOut, scaleTo = 0.97, ...rest }: PressableProps & { style?: StyleProp<ViewStyle>; scaleTo?: number; children?: React.ReactNode }) {
  const s = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return (
    <AnimatedPressable
      {...rest}
      onPressIn={(e) => {
        s.value = withSpring(scaleTo, { damping: 18, stiffness: 400 });
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        s.value = withSpring(1, { damping: 14, stiffness: 300 });
        onPressOut?.(e);
      }}
      style={[style, a]}
    >
      {children}
    </AnimatedPressable>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return <View style={[{ backgroundColor: t.surface, borderRadius: radius.card, padding: 18, gap: space.m }, shadow(t, 0.7), style]}>{children}</View>;
}

export function GradientCard({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return (
    <LinearGradient colors={t.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[{ borderRadius: 32, padding: 20, gap: space.l }, style]}>
      {children}
    </LinearGradient>
  );
}

export function H1({ children, style }: { children: React.ReactNode; style?: object }) {
  const t = useTheme();
  return <Text style={[{ color: t.ink, fontSize: 30, fontWeight: '900', letterSpacing: -0.6 }, style]}>{children}</Text>;
}

export function H2({ children, style }: { children: React.ReactNode; style?: object }) {
  const t = useTheme();
  return <Text style={[{ color: t.ink, fontSize: 18, fontWeight: '800' }, style]}>{children}</Text>;
}

export function Muted({ children, style, numberOfLines }: { children: React.ReactNode; style?: object; numberOfLines?: number }) {
  const t = useTheme();
  return (
    <Text numberOfLines={numberOfLines} style={[{ color: t.muted, fontSize: 14.5, lineHeight: 20 }, style]}>
      {children}
    </Text>
  );
}

// Шапка экрана поверх вкладок: назад, заголовок, действие справа
export function Header({ title, onBack, right, sub }: { title: string; onBack?: () => void; right?: React.ReactNode; sub?: string }) {
  const t = useTheme();
  return (
    <Row style={{ alignItems: 'center', minHeight: 52 }}>
      {onBack && <IconButton name="left" label="Назад" onPress={onBack} bg={t.surface} />}
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.ink, fontSize: 24, fontWeight: '900', letterSpacing: -0.4 }} numberOfLines={1}>
          {title}
        </Text>
        {!!sub && <Muted style={{ fontSize: 13 }}>{sub}</Muted>}
      </View>
      {right}
    </Row>
  );
}

type BtnProps = { title: string; onPress: () => void; kind?: 'primary' | 'soft' | 'danger' | 'ghost'; icon?: IconName; disabled?: boolean; style?: StyleProp<ViewStyle> };

export function Button({ title, onPress, kind = 'primary', icon, disabled, style }: BtnProps) {
  const t = useTheme();
  const bg = kind === 'primary' ? t.accent : kind === 'soft' ? t.accent2 : 'transparent';
  const fg = kind === 'primary' ? t.accentInk : kind === 'danger' ? t.danger : t.accent;
  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={() => {
        tap();
        onPress();
      }}
      style={[
        { backgroundColor: bg, minHeight: 56, borderRadius: radius.chip, paddingHorizontal: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s },
        kind === 'primary' && !disabled && shadow(t, 1.2),
        kind === 'danger' && { borderWidth: 1.5, borderColor: t.danger + '44' },
        { opacity: disabled ? 0.45 : 1 },
        style,
      ]}
    >
      {icon && <Icon name={icon} color={fg} size={20} />}
      <Text style={{ color: fg, fontSize: 16.5, fontWeight: '800' }}>{title}</Text>
    </Press>
  );
}

export function Chip({ title, on, onPress }: { title: string; on?: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Press
      accessibilityRole="button"
      accessibilityState={{ selected: !!on }}
      onPress={() => {
        tap();
        onPress();
      }}
      style={{ paddingHorizontal: 16, minHeight: 40, justifyContent: 'center', borderRadius: radius.chip, backgroundColor: on ? t.accent : t.surface2 }}
    >
      <Text style={{ color: on ? t.accentInk : t.ink, fontSize: 14.5, fontWeight: '700' }}>{title}</Text>
    </Press>
  );
}

export function Chips({ children }: { children: React.ReactNode }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>{children}</View>;
}

// Переключатель с ползунком, который переезжает под выбранный пункт
export function Segmented<T extends string>({ items, value, onChange, label }: { items: { id: T; title: string }[]; value: T | undefined; onChange: (v: T) => void; label?: string }) {
  const t = useTheme();
  const [w, setW] = useState(0);
  const i = items.findIndex((x) => x.id === value);
  const x = useSharedValue(0);
  const cell = w / items.length;
  useEffect(() => {
    if (i >= 0) x.value = withSpring(i * cell, { damping: 20, stiffness: 260 });
  }, [i, cell, x]);
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <View accessibilityRole="tablist" accessibilityLabel={label} onLayout={(e) => setW(e.nativeEvent.layout.width - 8)} style={{ flexDirection: 'row', backgroundColor: t.surface2, borderRadius: radius.chip, padding: 4 }}>
      {w > 0 && i >= 0 && <Animated.View style={[{ position: 'absolute', top: 4, bottom: 4, left: 4, width: cell, borderRadius: radius.chip, backgroundColor: t.surface }, shadow(t, 0.6), thumb]} />}
      {items.map((it) => {
        const on = it.id === value;
        return (
          <Pressable
            key={it.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => {
              tap();
              onChange(it.id);
            }}
            style={{ flex: 1, minHeight: 42, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}
          >
            <Text style={{ color: on ? t.accent : t.muted, fontSize: 14.5, fontWeight: on ? '800' : '700' }} numberOfLines={1}>
              {it.title}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Field({ label, suffix, style, onFocus, onBlur, ...rest }: TextInputProps & { label: string; suffix?: string }) {
  const t = useTheme();
  const [focus, setFocus] = useState(false);
  return (
    <View style={[{ gap: 6, flex: 1 }, style as object]}>
      <Text style={{ color: t.muted, fontSize: 13.5, fontWeight: '700', paddingLeft: 4 }}>{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: t.surface2, borderRadius: radius.field, borderWidth: 1.5, borderColor: focus ? t.accent : 'transparent', paddingHorizontal: 16 }}>
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={t.muted + '88'}
          selectionColor={t.accent}
          style={{ flex: 1, color: t.ink, fontSize: 17, fontWeight: '700', minHeight: 52 }}
          onFocus={(e) => {
            setFocus(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocus(false);
            onBlur?.(e);
          }}
          {...rest}
        />
        {suffix ? <Text style={{ color: t.muted, fontSize: 15, fontWeight: '600' }}>{suffix}</Text> : null}
      </View>
    </View>
  );
}

export function Row({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', gap: space.m }, style]}>{children}</View>;
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

// Кольцо: съедено из нормы, заполняется плавно, градиент от ягодного к лавандовому
export function Ring({ value, max, size = 150, stroke = 16, children, track }: { value: number; max: number; size?: number; stroke?: number; children?: React.ReactNode; track?: string }) {
  const t = useTheme();
  const id = 'g' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const r = (size - stroke) / 2;
  const len = 2 * Math.PI * r;
  const share = max > 0 ? Math.min(value / max, 1) : 0;
  const over = value > max && max > 0;
  const prog = useSharedValue(0);
  useEffect(() => {
    prog.value = withTiming(share, { duration: 800, easing: Easing.out(Easing.cubic) });
  }, [share, prog]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: len * (1 - prog.value), strokeOpacity: prog.value > 0.004 ? 1 : 0 }));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Defs>
          <SvgGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={t.accent} />
            <Stop offset="1" stopColor={t.lav} />
          </SvgGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track || t.surface} strokeOpacity={0.75} strokeWidth={stroke} fill="none" />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={over ? t.danger : `url(#${id})`}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${len} ${len}`}
          animatedProps={props}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      {children}
    </View>
  );
}

// Полоска белков, жиров или углеводов, растёт плавно
export function MacroBar({ label, value, max, color }: { label: string; value: number; max: number; color: string }) {
  const t = useTheme();
  const share = max > 0 ? Math.min(value / max, 1) : 0;
  const w = useSharedValue(0);
  useEffect(() => {
    w.value = withTiming(share, { duration: 700, easing: Easing.out(Easing.cubic) });
  }, [share, w]);
  const bar = useAnimatedStyle(() => ({ width: `${w.value * 100}%` }));
  return (
    <View style={{ flex: 1, gap: 6 }}>
      <Text style={{ color: t.heroInk, opacity: 0.7, fontSize: 13, fontWeight: '700' }}>{label}</Text>
      <View style={{ height: 10, borderRadius: 5, backgroundColor: t.surface + 'b0', overflow: 'hidden' }}>
        <Animated.View style={[{ height: 10, borderRadius: 5, backgroundColor: value > max * 1.1 ? t.danger : color }, bar]} />
      </View>
      <Text style={{ color: t.heroInk, fontSize: 14.5, fontWeight: '800' }}>
        {fmt(value)} <Text style={{ color: t.heroInk, opacity: 0.6, fontWeight: '600' }}>/ {fmt(max)} г</Text>
      </Text>
    </View>
  );
}

export function Macros({ p, f, c, style }: { p: number; f: number; c: number; style?: object }) {
  const t = useTheme();
  return (
    <Text style={[{ color: t.muted, fontSize: 13.5, fontWeight: '600' }, style]}>
      <Text style={{ color: t.prot, fontWeight: '800' }}>Б</Text> {fmt(p, 1)}  <Text style={{ color: t.fat, fontWeight: '800' }}>Ж</Text> {fmt(f, 1)}  <Text style={{ color: t.carb, fontWeight: '800' }}>У</Text> {fmt(c, 1)}
    </Text>
  );
}

// Иконки линиями, чтобы не тянуть шрифт иконок
export type IconName =
  | 'book' | 'search' | 'user' | 'plus' | 'left' | 'right' | 'scan' | 'close' | 'trash' | 'edit' | 'check' | 'flash' | 'pot' | 'tag'
  | 'sunrise' | 'sun' | 'apple' | 'moon' | 'copy' | 'heart' | 'grip' | 'undo' | 'sparkle' | 'down';

const PATHS: Record<IconName, string> = {
  book: 'M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2zM4 21V5M8 7h6',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-4.5-4.5',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  plus: 'M12 5v14M5 12h14',
  left: 'M15 18l-6-6 6-6',
  right: 'M9 18l6-6-6-6',
  down: 'M6 9l6 6 6-6',
  scan: 'M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M7 12h10',
  close: 'M6 6l12 12M18 6L6 18',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  edit: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
  check: 'M5 12l5 5 9-10',
  flash: 'M13 3L5 14h6l-1 7 8-11h-6z',
  pot: 'M4 10h16v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM2 10h2M20 10h2M9 6c0-1 1-1 1-2M14 6c0-1 1-1 1-2',
  tag: 'M3 12V4h8l10 10-8 8zM7.5 8.5h.01',
  sunrise: 'M3 18h18M7 18a5 5 0 0 1 10 0M12 4v4M4.9 10.9l1.4 1.4M19.1 10.9l-1.4 1.4M9 6l3-2 3 2',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  apple: 'M12 7c-2-1.5-6-1-6 4 0 4 2.5 9 6 8 3.5 1 6-4 6-8 0-5-4-5.5-6-4zM12 7c0-2 1-3.5 3-4',
  moon: 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z',
  copy: 'M9 9h10v11H9zM5 15V4h10',
  heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
  grip: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01',
  undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
  sparkle: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z',
};

export function Icon({ name, size = 24, color, width = 2 }: { name: IconName; size?: number; color: string; width?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d={PATHS[name]} stroke={color} strokeWidth={name === 'grip' ? 3 : width} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function IconButton({ name, onPress, label, color, bg, size = 44 }: { name: IconName; onPress: () => void; label: string; color?: string; bg?: string; size?: number }) {
  const t = useTheme();
  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      scaleTo={0.9}
      onPress={() => {
        tap();
        onPress();
      }}
      style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: bg || t.surface2 }}
    >
      <Icon name={name} color={color || t.ink} size={Math.round(size / 2)} />
    </Press>
  );
}

// Действие под строкой, которое открывается свайпом
export type SwipeAction = { icon: IconName; title: string; color: string; onAction: () => void };

function ActionPane({ a, side, progress }: { a: SwipeAction; side: 'left' | 'right'; progress: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    const p = Math.min(progress.value, 1.4);
    return { opacity: Math.min(1, p * 1.6), transform: [{ scale: 0.7 + Math.min(p, 1) * 0.3 }] };
  });
  return (
    <View style={{ width: 96, alignItems: side === 'left' ? 'flex-start' : 'flex-end', justifyContent: 'center', paddingHorizontal: 6 }}>
      <Animated.View style={[{ width: 84, flex: 1, borderRadius: radius.row, backgroundColor: a.color, alignItems: 'center', justifyContent: 'center', gap: 2 }, style]}>
        <Icon name={a.icon} color="#fff" size={22} />
        <Text style={{ color: '#fff', fontSize: 12.5, fontWeight: '800' }}>{a.title}</Text>
      </Animated.View>
    </View>
  );
}

// Строка со свайпами: протянуть влево или вправо, и срабатывает действие
export function SwipeRow({ children, left, right, style }: { children: React.ReactNode; left?: SwipeAction; right?: SwipeAction; style?: StyleProp<ViewStyle> }) {
  const ref = React.useRef<React.ComponentRef<typeof ReanimatedSwipeable>>(null);
  return (
    <ReanimatedSwipeable
      ref={ref}
      containerStyle={style}
      friction={1.4}
      overshootFriction={8}
      leftThreshold={70}
      rightThreshold={70}
      dragOffsetFromLeft={18}
      dragOffsetFromRight={-18}
      renderLeftActions={left ? (p) => <ActionPane a={left} side="left" progress={p} /> : undefined}
      renderRightActions={right ? (p) => <ActionPane a={right} side="right" progress={p} /> : undefined}
      onSwipeableOpen={(dir) => {
        bump();
        // RIGHT: палец ушёл вправо и открылось левое действие
        const a = dir === SwipeDirection.RIGHT ? left : right;
        ref.current?.close();
        a?.onAction();
      }}
    >
      {children}
    </ReanimatedSwipeable>
  );
}

export function useStyles<T>(make: (t: Theme) => T): T {
  const t = useTheme();
  return React.useMemo(() => make(t), [t, make]);
}
