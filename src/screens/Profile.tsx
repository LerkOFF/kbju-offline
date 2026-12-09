import Constants from 'expo-constants';
import { useSQLiteContext } from 'expo-sqlite';
import React, { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { ACTIVITY, GOALS, Goal, norm as calcNorm, PACE, Profile as P, Sex, validProfile } from '../calc';
import { fmt } from '../format';
import { useNav } from '../nav';
import { productsInfo } from '../products';
import { useTheme } from '../theme';
import { Button, Card, Chip, Chips, Field, H1, H2, Muted, Row, tap } from '../ui';
import { userDb } from '../userDb';

const toNum = (s: string) => parseFloat(s.replace(',', '.')) || 0;

export function Profile() {
  const t = useTheme();
  const nav = useNav();
  const db = useSQLiteContext();
  const saved = userDb.get<Partial<P>>('profile', {});
  const [sex, setSex] = useState<Sex | undefined>(saved.sex);
  const [age, setAge] = useState(saved.age ? String(saved.age) : '');
  const [height, setHeight] = useState(saved.height ? String(saved.height) : '');
  const [weight, setWeight] = useState(saved.weight ? String(saved.weight) : '');
  const [activity, setActivity] = useState(saved.activity || 1.375);
  const [goal, setGoal] = useState<Goal>(saved.goal || 'keep');
  const [pace, setPace] = useState(saved.pace || 0.5);
  const [info, setInfo] = useState<{ version: string; generic: number; off: number } | null>(null);

  useEffect(() => {
    productsInfo(db).then(setInfo).catch(() => setInfo(null));
  }, [db]);

  const draft: Partial<P> = { sex, age: toNum(age), height: toNum(height), weight: toNum(weight), activity, goal, pace };
  const valid = validProfile(draft);
  const n = valid ? calcNorm(draft) : null;
  const paces = goal === 'keep' ? [] : PACE[goal];

  const save = () => {
    if (!valid) return;
    userDb.set('profile', draft);
    nav.bump();
    nav.setTab('diary');
  };

  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}>
      <H1>Норма</H1>
      <Card>
        <Muted>Пол</Muted>
        <Chips>
          <Chip title="Мужской" on={sex === 'm'} onPress={() => setSex('m')} />
          <Chip title="Женский" on={sex === 'f'} onPress={() => setSex('f')} />
        </Chips>
        <Row>
          <Field label="Возраст" suffix="лет" value={age} onChangeText={setAge} keyboardType="number-pad" />
          <Field label="Рост" suffix="см" value={height} onChangeText={setHeight} keyboardType="number-pad" />
          <Field label="Вес" suffix="кг" value={weight} onChangeText={setWeight} keyboardType="decimal-pad" />
        </Row>
      </Card>

      <Card style={{ gap: 8 }}>
        <Muted>Активность</Muted>
        {ACTIVITY.map((a) => (
          <Pressable
            key={a.k}
            onPress={() => {
              tap();
              setActivity(a.k);
            }}
            style={{ padding: 12, borderRadius: 14, borderWidth: 1.5, borderColor: activity === a.k ? t.accent : t.line, backgroundColor: activity === a.k ? t.accent2 : 'transparent' }}
          >
            <Text style={{ color: t.ink, fontSize: 15.5, fontWeight: '700' }}>{a.t}</Text>
            <Muted style={{ fontSize: 13 }}>{a.d}</Muted>
          </Pressable>
        ))}
      </Card>

      <Card>
        <Muted>Цель</Muted>
        <Chips>
          {GOALS.map((g) => (
            <Chip key={g.v} title={g.t} on={goal === g.v} onPress={() => setGoal(g.v)} />
          ))}
        </Chips>
        {!!paces.length && (
          <>
            <Muted>Темп</Muted>
            <Chips>
              {paces.map((p) => (
                <Chip key={p.v} title={p.t} on={pace === p.v} onPress={() => setPace(p.v)} />
              ))}
            </Chips>
          </>
        )}
      </Card>

      {n ? (
        <Card style={{ backgroundColor: t.accent }}>
          <Text style={{ color: t.accentInk, opacity: 0.85, fontSize: 14 }}>Ваша норма в день</Text>
          <Text style={{ color: t.accentInk, fontSize: 40, fontWeight: '800' }}>{fmt(n.kcal)} ккал</Text>
          <Row style={{ justifyContent: 'space-between' }}>
            {[
              ['Белки', n.p],
              ['Жиры', n.f],
              ['Углеводы', n.c],
            ].map(([l, v]) => (
              <View key={l as string}>
                <Text style={{ color: t.accentInk, fontSize: 22, fontWeight: '800' }}>{fmt(v as number)} г</Text>
                <Text style={{ color: t.accentInk, opacity: 0.85, fontSize: 13 }}>{l}</Text>
              </View>
            ))}
          </Row>
          <Text style={{ color: t.accentInk, opacity: 0.85, fontSize: 13 }}>
            Обмен в покое {fmt(n.bmr)} ккал, с активностью {fmt(n.tdee)} ккал. Формула Миффлина - Сан Жеора.
            {n.floored ? ' Норма поднята до безопасного минимума.' : ''}
          </Text>
        </Card>
      ) : (
        <Muted>Укажите пол, возраст, рост и вес, норма посчитается сразу.</Muted>
      )}
      <Button title="Сохранить норму" icon="check" disabled={!valid} onPress={save} />

      <Card style={{ marginTop: 10 }}>
        <H2>О приложении</H2>
        <Muted>
          КБЖУ.Оффлайн {Constants.expoConfig?.version || ''}. Работает без интернета: база продуктов внутри приложения, дневник хранится только на телефоне.
        </Muted>
        {info && (
          <Muted>
            База от {info.version}: {fmt(info.generic + info.off)} продуктов, из них {fmt(info.off)} товаров с марками и штрихкодами и {fmt(info.generic)} продуктов без марки.
          </Muted>
        )}
        <Pressable onPress={() => Linking.openURL('https://world.openfoodfacts.org')}>
          <Muted>
            Товары с марками: <Text style={{ color: t.accent, fontWeight: '700' }}>Open Food Facts</Text>, участники проекта, лицензия ODbL.
          </Muted>
        </Pressable>
        <Muted>Значения средние и для ориентира. При болезнях норму согласуйте с врачом.</Muted>
      </Card>
    </ScrollView>
  );
}
