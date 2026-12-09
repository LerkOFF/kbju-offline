import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { fmt, Meal, MEALS, packGrams } from '../format';
import { useNav } from '../nav';
import type { Product } from '../products';
import { Text, TextInput } from '../text';
import { radius, shadow, useTheme } from '../theme';
import { Button, Card, Chip, Chips, Header, Muted, Segmented, tap } from '../ui';
import { Entry, ofGrams, userDb } from '../userDb';

// Ползунок веса: тянуть пальцем, шаг 5 г, лёгкий щелчок на каждых 50 г
function WeightSlider({ value, max, onChange }: { value: number; max: number; onChange: (v: number) => void }) {
  const t = useTheme();
  const [w, setW] = useState(0);
  const pos = useSharedValue(0);
  const start = useSharedValue(0);
  const last = useSharedValue(value);
  const dragging = useSharedValue(false);
  const width = useSharedValue(0);

  useEffect(() => {
    if (!w) return;
    width.value = w;
    if (!dragging.value) pos.value = withSpring(Math.min(value / max, 1) * w, { damping: 20, stiffness: 220 });
  }, [value, max, w, pos, width, dragging]);

  const emit = useCallback(
    (v: number) => {
      if (Math.floor(v / 50) !== Math.floor(last.value / 50)) tap();
      onChange(v);
    },
    [onChange, last]
  );

  const pan = usePanGesture({
    minDistance: 0,
    onBegin: (e) => {
      'worklet';
      dragging.value = true;
      start.value = Math.max(0, Math.min(e.x - 14, width.value));
      pos.value = start.value;
    },
    onUpdate: (e) => {
      'worklet';
      const p = Math.max(0, Math.min(start.value + e.translationX, width.value));
      pos.value = p;
      const v = Math.round(((p / Math.max(width.value, 1)) * max) / 5) * 5;
      if (v !== last.value) {
        scheduleOnRN(emit, v);
        last.value = v;
      }
    },
    onFinalize: () => {
      'worklet';
      const p = pos.value;
      const v = Math.round(((p / Math.max(width.value, 1)) * max) / 5) * 5;
      if (v !== last.value) {
        scheduleOnRN(emit, v);
        last.value = v;
      }
      dragging.value = false;
    },
  });

  const fill = useAnimatedStyle(() => ({ width: pos.value + 14 }));
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: pos.value }, { scale: withSpring(dragging.value ? 1.15 : 1) }] }));

  return (
    <GestureDetector gesture={pan}>
      <View accessibilityRole="adjustable" accessibilityLabel="Вес" accessibilityValue={{ min: 0, max, now: value, text: `${fmt(value)} г` }} style={{ height: 44, justifyContent: 'center' }}>
        <View onLayout={(e) => setW(e.nativeEvent.layout.width - 28)} style={{ height: 12, borderRadius: 6, backgroundColor: t.surface2, overflow: 'hidden' }}>
          <Animated.View style={[{ height: 12, backgroundColor: t.accent, borderRadius: 6 }, fill]} />
        </View>
        <Animated.View style={[{ position: 'absolute', left: 0, width: 28, height: 28, borderRadius: 14, backgroundColor: t.surface, borderWidth: 4, borderColor: t.accent }, shadow(t, 1.2), thumb]} />
      </View>
    </GestureDetector>
  );
}

export function Grams({ day, meal: meal0, product: p, entry }: { day: string; meal: Meal; product: Product; entry?: Entry }) {
  const t = useTheme();
  const nav = useNav();
  const [grams, setGrams] = useState(String(entry ? entry.grams : 100));
  const [meal, setMeal] = useState<Meal>(entry ? entry.meal : meal0);
  const g = parseFloat(grams.replace(',', '.')) || 0;
  const x = ofGrams(p, g);
  const pack = packGrams(p.qty);
  const portion = p.portion || (p.source === 'custom' ? userDb.customById(Number(p.key.slice(7)))?.portion : undefined);
  const quick = [50, 100, 150, 200, 250, ...(pack && ![50, 100, 150, 200, 250].includes(pack) ? [pack] : [])];
  // шкала ползунка один раз на экран, чтобы не прыгала под пальцем
  const max = useRef(Math.max(500, Math.ceil(Math.max(pack || 0, (portion || 0) * 2, g * 1.5) / 100) * 100)).current;

  const save = () => {
    if (!(g > 0 && g <= 5000)) return;
    if (entry) userDb.updateEntry(entry.id, meal, g);
    else userDb.addEntry(day, meal, p, g);
    nav.bump();
    nav.popToTabs();
    nav.setTab('diary');
    nav.setDay(day);
    nav.toast(entry ? 'Запись обновлена' : `Записано в «${meal}»`);
  };

  return (
    <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets keyboardDismissMode="interactive" contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}>
      <Header title={entry ? 'Изменить запись' : 'Сколько съели'} onBack={nav.pop} />
      <Card style={{ gap: 6 }}>
        <Text style={{ color: t.ink, fontSize: 20, fontWeight: '900', lineHeight: 25 }}>{p.name}</Text>
        {!!(p.brand || p.qty) && <Muted>{[p.brand, p.qty].filter(Boolean).join(' · ')}</Muted>}
        <Muted style={{ fontWeight: '600' }}>
          На 100 г: {fmt(p.kcal)} ккал · Б {fmt(p.p, 1)} · Ж {fmt(p.f, 1)} · У {fmt(p.c, 1)}
        </Muted>
      </Card>

      <Card style={{ gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: 6 }}>
          <TextInput
            accessibilityLabel="Вес, граммы"
            value={grams}
            onChangeText={setGrams}
            keyboardType="decimal-pad"
            selectTextOnFocus
            selectionColor={t.accent}
            style={{ color: t.ink, fontSize: 52, fontWeight: '900', minWidth: 90, textAlign: 'center', padding: 0, letterSpacing: -1 }}
          />
          <Text style={{ color: t.muted, fontSize: 22, fontWeight: '800' }}>г</Text>
        </View>
        <WeightSlider value={g} max={max} onChange={(v) => setGrams(String(v))} />
        {!!portion && (
          <Chips>
            {[0.5, 1, 2].map((k) => {
              const v = Math.round(portion * k);
              return <Chip key={k} title={`${k === 0.5 ? '½ порции' : k === 1 ? '1 порция' : '2 порции'} · ${v} г`} on={g === v} onPress={() => setGrams(String(v))} />;
            })}
          </Chips>
        )}
        <Chips>
          {quick.map((v) => (
            <Chip key={v} title={v === pack ? `упаковка ${v} г` : `${v} г`} on={g === v} onPress={() => setGrams(String(v))} />
          ))}
        </Chips>
      </Card>

      <View style={{ flexDirection: 'row', gap: 8 }}>
        {[
          ['ккал', x.kcal, t.accent, 0],
          ['белки', x.p, t.prot, 1],
          ['жиры', x.f, t.fat, 1],
          ['углев.', x.c, t.carb, 1],
        ].map(([label, v, color, d]) => (
          <View key={label as string} style={{ flex: 1, alignItems: 'center', paddingVertical: 12, borderRadius: radius.row, backgroundColor: (color as string) + '1f' }}>
            <Text style={{ color: color as string, fontSize: 21, fontWeight: '900' }}>{fmt(v as number, d as number)}</Text>
            <Text style={{ color: t.muted, fontSize: 12.5, fontWeight: '700' }}>{label as string}</Text>
          </View>
        ))}
      </View>

      <Segmented label="Приём пищи" items={MEALS.map((m) => ({ id: m, title: m }))} value={meal} onChange={setMeal} />

      <Button title={entry ? 'Сохранить' : `Добавить в «${meal}»`} icon="check" disabled={!(g > 0 && g <= 5000)} onPress={save} />
      {entry && (
        <Button
          kind="danger"
          icon="trash"
          title="Удалить запись"
          onPress={() => {
            userDb.deleteEntry(entry.id);
            nav.bump();
            nav.pop();
            nav.toast(`«${entry.name}» удалено`, {
              title: 'Вернуть',
              run: () => {
                userDb.restoreEntry(entry);
                nav.bump();
              },
            });
          }}
        />
      )}
    </ScrollView>
  );
}
