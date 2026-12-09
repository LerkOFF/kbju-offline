import React, { useState } from 'react';
import { ScrollView, Text } from 'react-native';
import { fmt, Meal } from '../format';
import { useNav } from '../nav';
import { norm } from '../products';
import { useTheme } from '../theme';
import { Button, Card, Field, IconButton, Muted, Row } from '../ui';
import { userDb } from '../userDb';

const num = (s: string) => parseFloat(s.replace(',', '.'));

// Свой продукт: если штрихкода нет в базе или нужен домашний рецепт. Хранится только на телефоне
export function CustomProduct({ day, meal, code, draft: name0 }: { day: string; meal: Meal; code?: string; draft?: string }) {
  const t = useTheme();
  const nav = useNav();
  const [name, setName] = useState(name0 || '');
  const [brand, setBrand] = useState('');
  const [qty, setQty] = useState('');
  const [kcal, setKcal] = useState('');
  const [p, setP] = useState('');
  const [f, setF] = useState('');
  const [c, setC] = useState('');

  const v = { kcal: num(kcal), p: num(p), f: num(f), c: num(c) };
  const filled = [v.p, v.f, v.c].every((x) => x >= 0 && x <= 100) && v.p + v.f + v.c <= 105;
  const calc = filled ? 4 * v.p + 9 * v.f + 4 * v.c : NaN;
  const kcalOk = v.kcal >= 0 && v.kcal <= 950;
  const tooMuch = v.kcal > 950; // больше 900 ккал на 100 г не бывает даже у масла: почти наверняка кДж
  const ok = name.trim().length > 1 && filled && kcalOk;
  // Предупреждение, если калорийность сильно не сходится с БЖУ: частая опечатка, кДж вместо ккал
  const mismatch = filled && kcalOk && Math.abs(v.kcal - calc) > Math.max(45, 0.3 * Math.max(v.kcal, calc));

  const save = () => {
    const product = userDb.addCustom(
      { code: code || '', name: name.trim(), brand: brand.trim(), qty: qty.trim(), ...v },
      norm(`${name} ${brand}`)
    );
    nav.replace({ name: 'grams', day, meal, product });
  };

  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}>
      <Row style={{ alignItems: 'center' }}>
        <IconButton name="left" label="Назад" onPress={nav.pop} />
        <Text style={{ color: t.ink, fontSize: 20, fontWeight: '800', flex: 1 }}>Свой продукт</Text>
      </Row>
      {code ? (
        <Muted>
          Штрихкода {code} нет в базе. Перепишите данные с этикетки, в следующий раз продукт найдётся по этому штрихкоду.
        </Muted>
      ) : (
        <Muted>Данные с этикетки, на 100 г. Продукт сохранится в телефоне и будет находиться в поиске.</Muted>
      )}
      <Card>
        <Field label="Название" value={name} onChangeText={setName} placeholder="Например, сырники домашние" autoFocus={!name0} />
        <Row>
          <Field label="Марка" value={brand} onChangeText={setBrand} placeholder="Необязательно" />
          <Field label="Упаковка" value={qty} onChangeText={setQty} placeholder="400 г" />
        </Row>
      </Card>
      <Card>
        <Muted>Пищевая ценность на 100 г</Muted>
        <Field label="Калорийность" suffix="ккал" value={kcal} onChangeText={setKcal} keyboardType="decimal-pad" />
        <Row>
          <Field label="Белки" suffix="г" value={p} onChangeText={setP} keyboardType="decimal-pad" />
          <Field label="Жиры" suffix="г" value={f} onChangeText={setF} keyboardType="decimal-pad" />
          <Field label="Углеводы" suffix="г" value={c} onChangeText={setC} keyboardType="decimal-pad" />
        </Row>
        {tooMuch && (
          <Muted style={{ color: t.danger }}>
            Больше 900 ккал на 100 г не бывает: похоже, это кДж. В ккал это около {fmt(v.kcal / 4.184)}.
          </Muted>
        )}
        {mismatch && (
          <Muted style={{ color: t.danger }}>
            По белкам, жирам и углеводам выходит около {fmt(calc)} ккал. Проверьте: на этикетке рядом часто стоят кДж.
          </Muted>
        )}
      </Card>
      <Button title="Сохранить и добавить" icon="check" disabled={!ok} onPress={save} />
      {!ok && !tooMuch && <Muted style={{ textAlign: 'center' }}>Нужны название, калорийность, белки, жиры и углеводы.</Muted>}
    </ScrollView>
  );
}
