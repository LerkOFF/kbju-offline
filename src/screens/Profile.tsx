import Constants from 'expo-constants';
import { useSQLiteContext } from 'expo-sqlite';
import React, { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, View } from 'react-native';
import { Text } from '../text';
import { ACTIVITY, GOALS, Goal, ManualNorm, manualNorm, norm as calcNorm, Norm, PACE, Profile as P, Sex, validManual, validProfile } from '../calc';
import { fmt } from '../format';
import { useNav } from '../nav';
import { productsInfo } from '../products';
import { useTheme } from '../theme';
import { Button, Card, Chip, Chips, Field, GradientCard, H1, H2, Muted, Row, Segmented, tap } from '../ui';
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
  const manual0 = userDb.get<Partial<ManualNorm> | null>('manualNorm', null);
  const [mode, setMode] = useState<'calc' | 'manual'>(userDb.get<'calc' | 'manual'>('normMode', 'calc'));
  const [mk, setMk] = useState(manual0?.kcal ? String(manual0.kcal) : '');
  const [mp, setMp] = useState(manual0?.p !== undefined ? String(manual0.p) : '');
  const [mf, setMf] = useState(manual0?.f !== undefined ? String(manual0.f) : '');
  const [mc, setMc] = useState(manual0?.c !== undefined ? String(manual0.c) : '');
  const [info, setInfo] = useState<{ version: string; generic: number; off: number } | null>(null);

  useEffect(() => {
    productsInfo(db).then(setInfo).catch(() => setInfo(null));
  }, [db]);

  const draft: Partial<P> = { sex, age: toNum(age), height: toNum(height), weight: toNum(weight), activity, goal, pace };
  const valid = validProfile(draft);
  const n = valid ? calcNorm(draft) : null;
  const paces = goal === 'keep' ? [] : PACE[goal];

  // Ручная норма: калории обязательны, пустые Б/Ж/У досчитываются
  const opt = (x: string) => (x.trim() ? toNum(x) : undefined);
  const md: Partial<ManualNorm> = { kcal: toNum(mk), p: opt(mp), f: opt(mf), c: opt(mc) };
  const mValid = validManual(md);
  const mn = mValid ? manualNorm(md as ManualNorm) : null;
  const fromMacros = mn ? mn.p * 4 + mn.f * 9 + mn.c * 4 : 0;
  const mismatch = mn && md.p !== undefined && md.f !== undefined && md.c !== undefined && Math.abs(fromMacros - mn.kcal) > mn.kcal * 0.1;
  const takeCalc = () => {
    if (!n) return;
    setMk(String(n.kcal));
    setMp(String(n.p));
    setMf(String(n.f));
    setMc(String(n.c));
  };

  const save = () => {
    if (mode === 'manual') {
      if (!mValid) return;
      userDb.set('manualNorm', md);
    } else {
      if (!valid) return;
      userDb.set('profile', draft);
    }
    userDb.set('normMode', mode);
    nav.bump();
    nav.setTab('diary');
  };

  const Result = ({ x, title, note }: { x: Norm; title: string; note: string }) => (
    <GradientCard style={{ gap: 10 }}>
      <Text style={{ color: t.heroInk, opacity: 0.75, fontSize: 14, fontWeight: '700' }}>{title}</Text>
      <Text style={{ color: t.heroInk, fontSize: 42, fontWeight: '900', letterSpacing: -1 }}>{fmt(x.kcal)} ккал</Text>
      <Row style={{ gap: 8 }}>
        {[
          ['Белки', x.p, t.prot],
          ['Жиры', x.f, t.fat],
          ['Углеводы', x.c, t.carb],
        ].map(([l, v, c]) => (
          <View key={l as string} style={{ flex: 1, backgroundColor: t.surface + 'b8', borderRadius: 18, paddingVertical: 10, alignItems: 'center' }}>
            <Text style={{ color: c as string, fontSize: 22, fontWeight: '900' }}>{fmt(v as number)} г</Text>
            <Text style={{ color: t.heroInk, opacity: 0.7, fontSize: 13, fontWeight: '700' }}>{l}</Text>
          </View>
        ))}
      </Row>
      <Text style={{ color: t.heroInk, opacity: 0.75, fontSize: 13, fontWeight: '600' }}>{note}</Text>
    </GradientCard>
  );

  return (
    <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets keyboardDismissMode="interactive" showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 130 }}>
      <View>
        <H1>Норма</H1>
        <Muted style={{ fontWeight: '600' }}>Сколько калорий и БЖУ вам нужно в день</Muted>
      </View>
      <Card>
        <Segmented
          label="Как задать норму"
          items={[
            { id: 'calc', title: 'Рассчитать' },
            { id: 'manual', title: 'Задать самой' },
          ]}
          value={mode}
          onChange={setMode}
        />
        <Muted style={{ fontSize: 13.5 }}>
          {mode === 'calc'
            ? 'По полу, возрасту, росту, весу, активности и цели.'
            : 'Свои калории и, если нужно, белки, жиры и углеводы: например, от врача или тренера.'}
        </Muted>
      </Card>

      {mode === 'manual' && (
        <>
          <Card>
            <Field label="Калорий в день" suffix="ккал" value={mk} onChangeText={setMk} keyboardType="number-pad" placeholder="2000" />
            <Row>
              <Field label="Белки" suffix="г" value={mp} onChangeText={setMp} keyboardType="number-pad" placeholder={mn ? fmt(mn.p) : ''} />
              <Field label="Жиры" suffix="г" value={mf} onChangeText={setMf} keyboardType="number-pad" placeholder={mn ? fmt(mn.f) : ''} />
              <Field label="Углеводы" suffix="г" value={mc} onChangeText={setMc} keyboardType="number-pad" placeholder={mn ? fmt(mn.c) : ''} />
            </Row>
            <Muted style={{ fontSize: 13.5 }}>Белки, жиры и углеводы можно не заполнять: разделим калории как 25% белков, 30% жиров и остальное углеводы.</Muted>
            {mismatch && (
              <Muted style={{ color: t.danger }}>
                По белкам, жирам и углеводам выходит {fmt(fromMacros)} ккал, а не {fmt(mn!.kcal)}. Так можно, но проверьте цифры.
              </Muted>
            )}
            {!!mk.trim() && !mValid && <Muted style={{ color: t.danger }}>Калории от 800 до 6000 в день, граммы от 0 до 600.</Muted>}
            {n && <Button kind="soft" title={`Взять из расчёта: ${fmt(n.kcal)} ккал`} onPress={takeCalc} />}
          </Card>
          {mn && <Result x={mn} title="Ваша норма в день" note="Задана вручную. Дневник считает по ней." />}
          <Button title="Сохранить норму" icon="check" disabled={!mValid} onPress={save} />
        </>
      )}

      {mode === 'calc' && (
        <>
          <Card>
            <Muted>Пол</Muted>
            <Segmented
              label="Пол"
              items={[
                { id: 'f', title: 'Женский' },
                { id: 'm', title: 'Мужской' },
              ]}
              value={sex}
              onChange={setSex}
            />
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
            <Result
              x={n}
              title="Ваша норма в день"
              note={`Обмен в покое ${fmt(n.bmr)} ккал, с активностью ${fmt(n.tdee)} ккал. Формула Миффлина - Сан Жеора.${n.floored ? ' Норма поднята до безопасного минимума.' : ''}`}
            />
          ) : (
            <Muted>Укажите пол, возраст, рост и вес, норма посчитается сразу.</Muted>
          )}
          <Button title="Сохранить норму" icon="check" disabled={!valid} onPress={save} />
        </>
      )}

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
