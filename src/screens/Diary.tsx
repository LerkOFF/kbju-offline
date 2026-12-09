import React, { useMemo } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { DEFAULT_NORM, norm as calcNorm, Profile, validProfile } from '../calc';
import { dayKey, dayLabel, fmt, MEALS, shiftDay } from '../format';
import { useNav } from '../nav';
import { useTheme } from '../theme';
import { Button, Card, H2, IconButton, MacroBar, Macros, Muted, Ring, Row, tap } from '../ui';
import { ofGrams, userDb } from '../userDb';

export function Diary() {
  const t = useTheme();
  const nav = useNav();
  const { day } = nav;
  const entries = useMemo(() => userDb.entries(day), [day, nav.version]);
  const profile = useMemo(() => userDb.get<Partial<Profile>>('profile', {}), [nav.version]);
  const n = validProfile(profile) ? calcNorm(profile) : DEFAULT_NORM;
  const hasProfile = validProfile(profile);

  const total = entries.reduce(
    (s, e) => {
      const x = ofGrams(e, e.grams);
      return { kcal: s.kcal + x.kcal, p: s.p + x.p, f: s.f + x.f, c: s.c + x.c };
    },
    { kcal: 0, p: 0, f: 0, c: 0 }
  );
  const left = n.kcal - Math.round(total.kcal);
  const isToday = day === dayKey();

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}>
      <Row style={{ alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton name="left" label="Предыдущий день" onPress={() => nav.setDay(shiftDay(day, -1))} />
        <Text style={{ color: t.ink, fontSize: 20, fontWeight: '800' }}>{dayLabel(day)}</Text>
        {isToday ? <View style={{ width: 44 }} /> : <IconButton name="right" label="Следующий день" onPress={() => nav.setDay(shiftDay(day, 1))} />}
      </Row>

      <Card>
        <Row style={{ alignItems: 'center', gap: 18 }}>
          <Ring value={total.kcal} max={n.kcal}>
            <Text style={{ color: t.ink, fontSize: 26, fontWeight: '800' }}>{fmt(total.kcal)}</Text>
            <Muted style={{ fontSize: 12.5 }}>из {fmt(n.kcal)} ккал</Muted>
          </Ring>
          <View style={{ flex: 1, gap: 4 }}>
            <Muted>{left >= 0 ? 'Осталось' : 'Сверх нормы'}</Muted>
            <Text style={{ color: left >= 0 ? t.ink : t.danger, fontSize: 30, fontWeight: '800' }}>{fmt(Math.abs(left))}</Text>
            <Muted>ккал</Muted>
          </View>
        </Row>
        <Row>
          <MacroBar label="Белки" value={total.p} max={n.p} color={t.prot} />
          <MacroBar label="Жиры" value={total.f} max={n.f} color={t.fat} />
          <MacroBar label="Углеводы" value={total.c} max={n.c} color={t.carb} />
        </Row>
        {!hasProfile && (
          <Pressable onPress={() => nav.setTab('profile')}>
            <Muted style={{ color: t.accent, fontWeight: '700' }}>Норма {fmt(n.kcal)} ккал взята для примера. Рассчитать свою →</Muted>
          </Pressable>
        )}
      </Card>

      {MEALS.map((meal) => {
        const items = entries.filter((e) => e.meal === meal);
        const sum = items.reduce((s, e) => s + ofGrams(e, e.grams).kcal, 0);
        return (
          <Card key={meal} style={{ gap: 8 }}>
            <Row style={{ alignItems: 'center' }}>
              <H2 style={{ flex: 1 }}>{meal}</H2>
              <Muted>{fmt(sum)} ккал</Muted>
              <IconButton name="plus" label={`Добавить в ${meal}`} bg={t.accent2} color={t.accent} onPress={() => nav.push({ name: 'add', day, meal })} />
            </Row>
            {items.map((e) => {
              const x = ofGrams(e, e.grams);
              return (
                <Pressable
                  key={e.id}
                  onPress={() => {
                    tap();
                    nav.push({ name: 'grams', day, meal, entry: e, product: { key: e.product_key, source: 'generic', code: e.code, name: e.name, brand: e.brand, qty: '', cat: '', kcal: e.kcal, p: e.p, f: e.f, c: e.c } });
                  }}
                  style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderTopWidth: 1, borderTopColor: t.line, opacity: pressed ? 0.6 : 1 })}
                >
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ color: t.ink, fontSize: 15.5, fontWeight: '600' }} numberOfLines={2}>
                      {e.name}
                      {e.brand ? <Text style={{ color: t.muted, fontWeight: '400' }}> · {e.brand}</Text> : null}
                    </Text>
                    <Muted style={{ fontSize: 13 }}>
                      {fmt(e.grams)} г · <Macros p={x.p} f={x.f} c={x.c} />
                    </Muted>
                  </View>
                  <Text style={{ color: t.ink, fontSize: 16, fontWeight: '700' }}>{fmt(x.kcal)}</Text>
                </Pressable>
              );
            })}
            {!items.length && <Button kind="soft" title="Добавить продукт" icon="plus" onPress={() => nav.push({ name: 'add', day, meal })} />}
          </Card>
        );
      })}
    </ScrollView>
  );
}
