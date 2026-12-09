import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { fmt, Meal, MEALS, packGrams } from '../format';
import { useNav } from '../nav';
import type { Product } from '../products';
import { useTheme } from '../theme';
import { Button, Card, Chip, Chips, Field, IconButton, Muted, Row } from '../ui';
import { Entry, ofGrams, userDb } from '../userDb';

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

  const save = () => {
    if (!(g > 0 && g <= 5000)) return;
    if (entry) userDb.updateEntry(entry.id, meal, g);
    else userDb.addEntry(day, meal, p, g);
    nav.bump();
    nav.popToTabs();
    nav.setTab('diary');
    nav.setDay(day);
  };

  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, gap: 14 }}>
      <Row style={{ alignItems: 'center' }}>
        <IconButton name="left" label="Назад" onPress={nav.pop} />
        <Text style={{ color: t.ink, fontSize: 20, fontWeight: '800', flex: 1 }} numberOfLines={1}>
          {entry ? 'Изменить запись' : 'Сколько съели'}
        </Text>
      </Row>
      <Card>
        <Text style={{ color: t.ink, fontSize: 19, fontWeight: '700' }}>{p.name}</Text>
        {!!(p.brand || p.qty) && <Muted>{[p.brand, p.qty].filter(Boolean).join(' · ')}</Muted>}
        <Muted>
          На 100 г: {fmt(p.kcal)} ккал · Б {fmt(p.p, 1)} · Ж {fmt(p.f, 1)} · У {fmt(p.c, 1)}
        </Muted>
      </Card>
      <Card>
        <Field label="Вес, граммы" suffix="г" value={grams} onChangeText={setGrams} keyboardType="decimal-pad" selectTextOnFocus autoFocus={!entry} />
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
        <Row style={{ justifyContent: 'space-between', paddingTop: 4 }}>
          {[
            ['ккал', x.kcal, t.ink, 0],
            ['белки', x.p, t.prot, 1],
            ['жиры', x.f, t.fat, 1],
            ['углев.', x.c, t.carb, 1],
          ].map(([label, v, color, d]) => (
            <View key={label as string} style={{ alignItems: 'center', flex: 1 }}>
              <Text style={{ color: color as string, fontSize: 22, fontWeight: '800' }}>{fmt(v as number, d as number)}</Text>
              <Muted style={{ fontSize: 12.5 }}>{label as string}</Muted>
            </View>
          ))}
        </Row>
      </Card>
      <Card>
        <Muted>Приём пищи</Muted>
        <Chips>
          {MEALS.map((m) => (
            <Chip key={m} title={m} on={meal === m} onPress={() => setMeal(m)} />
          ))}
        </Chips>
      </Card>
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
          }}
        />
      )}
    </ScrollView>
  );
}
