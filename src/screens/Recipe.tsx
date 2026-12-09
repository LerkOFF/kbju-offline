import { useSQLiteContext } from 'expo-sqlite';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { Text, TextInput } from '../text';
import { fmt, Meal } from '../format';
import { useNav } from '../nav';
import { norm, Product, searchProducts } from '../products';
import { radius, useTheme } from '../theme';
import { Button, Card, Field, Header, Icon, IconButton, Macros, Muted, Row, SwipeRow, tap } from '../ui';
import { ofGrams, RecipeItem, recipeTotals, userDb } from '../userDb';

const num = (s: string) => parseFloat(s.replace(',', '.'));

type Item = RecipeItem & { g: string }; // g: вес как его набирают в поле

// Своё блюдо: ингредиенты с весом и вес готового блюда, КБЖУ на 100 г готового считаем сами
export function Recipe({ day, meal, draft, id, back }: { day: string; meal: Meal; draft?: string; id?: number; back?: boolean }) {
  const t = useTheme();
  const nav = useNav();
  const db = useSQLiteContext();
  const saved = id ? userDb.customRaw(id) : null;
  const [name, setName] = useState(saved?.name || draft || '');
  const [items, setItems] = useState<Item[]>(() => (id ? userDb.recipeItems(id).map((i) => ({ ...i, g: String(i.grams) })) : []));
  const [cooked, setCooked] = useState(saved?.yield ? String(saved.yield) : '');
  const [portions, setPortions] = useState(saved?.portions ? String(saved.portions) : '');
  const [adding, setAdding] = useState(!id);
  const [q, setQ] = useState('');
  const [found, setFound] = useState<Product[]>([]);
  const seq = useRef(0);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    const n = ++seq.current;
    if (!q.trim()) {
      setFound([]);
      return;
    }
    const timer = setTimeout(() => {
      searchProducts(db, q, 12)
        .then((r) => n === seq.current && setFound(r.filter((p) => p.key !== `custom:${id}`).slice(0, 8)))
        .catch(() => n === seq.current && setFound([]));
    }, 120);
    return () => clearTimeout(timer);
  }, [q, db, id]);

  const list: RecipeItem[] = items.map((i) => ({ ...i, grams: num(i.g) || 0 }));
  const cookedG = num(cooked);
  const portionsN = num(portions);
  const tot = recipeTotals(list, cookedG > 0 ? cookedG : undefined);
  const gramsOk = list.length > 0 && list.every((i) => i.grams > 0 && i.grams <= 20000);
  const cookedOk = !cooked.trim() || (cookedG > 0 && cookedG <= 50000);
  const portionsOk = !portions.trim() || (portionsN >= 1 && portionsN <= 100);
  // больше 900 ккал на 100 г не бывает даже у масла: почти всегда опечатка в весе готового
  const tooDense = gramsOk && tot.per100.kcal > 900;
  const ok = name.trim().length > 1 && gramsOk && cookedOk && portionsOk && !tooDense;
  // Вес готового сильно отличается от сырого: обычно опечатка или забыли ингредиент
  const oddCooked = cookedG > 0 && tot.raw > 0 && (cookedG > tot.raw * 2.5 || cookedG < tot.raw * 0.3);
  const portion = portionsN >= 1 && tot.weight > 0 ? tot.weight / portionsN : 0;

  const add = (p: Product) => {
    tap();
    setItems((s) => [...s, { product_key: p.key, name: p.name, brand: p.brand, grams: 100, g: '100', kcal: p.kcal, p: p.p, f: p.f, c: p.c }]);
    setQ('');
    setAdding(false);
  };
  const setG = (k: number, g: string) => setItems((s) => s.map((i, j) => (j === k ? { ...i, g } : i)));
  const remove = (k: number) => setItems((s) => s.filter((_, j) => j !== k));

  const save = () => {
    if (!ok) return;
    const product = userDb.saveRecipe(
      { id, name: name.trim(), cooked: cookedG > 0 ? cookedG : undefined, portions: portionsN >= 1 ? portionsN : undefined, items: list },
      norm(name)
    );
    nav.bump();
    if (id || back) nav.pop();
    else nav.replace({ name: 'grams', day, meal, product });
  };

  const del = () =>
    Alert.alert('Удалить блюдо?', 'Записи в дневнике останутся как были.', [
      { text: 'Отмена', style: 'cancel' },
      {
        text: 'Удалить',
        style: 'destructive',
        onPress: () => {
          userDb.deleteCustom(id!);
          nav.bump();
          nav.pop();
        },
      },
    ]);

  return (
    <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets keyboardDismissMode="interactive" contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}>
      <Header title={id ? 'Моё блюдо' : 'Новое блюдо'} onBack={nav.pop} />

      <Card>
        <Field label="Название" value={name} onChangeText={setName} placeholder="Например, пирог с яблоками" />
      </Card>

      <Card style={{ gap: 10 }}>
        <Row style={{ alignItems: 'center' }}>
          <Text style={{ color: t.ink, fontSize: 18, fontWeight: '900', flex: 1 }}>Ингредиенты</Text>
          {!!items.length && <Muted>{fmt(tot.raw)} г · {fmt(tot.total.kcal)} ккал</Muted>}
        </Row>
        {!items.length && !adding && <Muted>Добавьте всё, что положили: муку, яйца, масло, сахар, начинку.</Muted>}
        {items.map((i, k) => {
          const g = num(i.g) || 0;
          return (
            <SwipeRow key={`${i.product_key}-${k}`} right={{ icon: 'trash', title: 'Убрать', color: t.danger, onAction: () => remove(k) }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, paddingLeft: 14, borderRadius: radius.row, backgroundColor: t.bg }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ color: t.ink, fontSize: 15, fontWeight: '600' }} numberOfLines={2}>
                  {i.name}
                </Text>
                <Muted style={{ fontSize: 12.5 }} numberOfLines={1}>
                  {[i.brand, `${fmt(ofGrams(i, g).kcal)} ккал`].filter(Boolean).join(' · ')}
                </Muted>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: t.surface, borderRadius: 14, borderWidth: 1.5, borderColor: g > 0 ? 'transparent' : t.danger, paddingHorizontal: 10, width: 92 }}>
                <TextInput
                  accessibilityLabel={`Вес: ${i.name}`}
                  value={i.g}
                  onChangeText={(v) => setG(k, v)}
                  keyboardType="decimal-pad"
                  selectTextOnFocus
                  style={{ flex: 1, color: t.ink, fontSize: 16, fontWeight: '800', minHeight: 42, textAlign: 'right' }}
                />
                <Text style={{ color: t.muted, marginLeft: 4 }}>г</Text>
              </View>
              <IconButton name="close" label={`Убрать ${i.name}`} size={38} bg={t.surface} onPress={() => remove(k)} />
            </View>
            </SwipeRow>
          );
        })}

        {adding ? (
          <View style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: t.surface2, borderRadius: radius.field, paddingHorizontal: 14, borderWidth: 1, borderColor: t.accent }}>
              <Icon name="search" color={t.muted} size={20} />
              <TextInput
                accessibilityLabel="Поиск ингредиента"
                value={q}
                onChangeText={setQ}
                placeholder="Мука, яйцо, сахар, масло"
                placeholderTextColor={t.muted + '88'}
                autoFocus={!!items.length || !!name}
                autoCorrect={false}
                style={{ flex: 1, color: t.ink, fontSize: 16.5, minHeight: 48 }}
              />
              {!!items.length && <IconButton name="close" label="Закрыть поиск" onPress={() => (setQ(''), setAdding(false))} />}
            </View>
            {found.map((p) => (
              <Pressable
                key={p.key}
                onPress={() => add(p)}
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 14, backgroundColor: pressed ? t.accent2 : t.surface2 })}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ color: t.ink, fontSize: 15, fontWeight: '600' }} numberOfLines={1}>
                    {p.name}
                  </Text>
                  <Muted style={{ fontSize: 12.5 }} numberOfLines={1}>
                    {[p.recipe ? 'моё блюдо' : p.source === 'custom' ? 'мой продукт' : p.brand || (p.source === 'generic' ? 'без марки' : ''), `${fmt(p.kcal)} ккал/100 г`].filter(Boolean).join(' · ')}
                  </Muted>
                </View>
                <Icon name="plus" color={t.accent} size={20} />
              </Pressable>
            ))}
            {!!q.trim() && !found.length && <Muted>Не нашли. Создайте сначала продукт через «Мои продукты», потом добавьте сюда.</Muted>}
          </View>
        ) : (
          <Button kind="soft" icon="plus" title="Добавить ингредиент" onPress={() => setAdding(true)} />
        )}
      </Card>

      <Card>
        <Text style={{ color: t.ink, fontSize: 17, fontWeight: '700' }}>Готовое блюдо</Text>
        <Row>
          <Field
            label="Вес готового"
            suffix="г"
            value={cooked}
            onChangeText={setCooked}
            keyboardType="decimal-pad"
            placeholder={tot.raw ? fmt(tot.raw) : ''}
            onFocus={() => setTimeout(() => scroll.current?.scrollToEnd(), 250)}
          />
          <Field label="Порций" value={portions} onChangeText={setPortions} keyboardType="number-pad" placeholder="Необяз." />
        </Row>
        <Muted style={{ fontSize: 13.5 }}>
          Взвесьте всё блюдо после готовки. При варке и выпечке вес меняется, без него КБЖУ на 100 г посчитаем по весу сырых продуктов.
        </Muted>
        {tooDense && <Muted style={{ color: t.danger }}>Выходит больше 900 ккал на 100 г, так не бывает. Проверьте вес готового блюда и граммы ингредиентов.</Muted>}
        {oddCooked && !tooDense && <Muted style={{ color: t.danger }}>Готовое весит сильно иначе, чем ингредиенты ({fmt(tot.raw)} г). Проверьте вес.</Muted>}
      </Card>

      {gramsOk && (
        <Card style={{ backgroundColor: t.accent }}>
          <Text style={{ color: t.accentInk, opacity: 0.85, fontSize: 14 }}>На 100 г готового блюда</Text>
          <Text style={{ color: t.accentInk, fontSize: 34, fontWeight: '800' }}>{fmt(tot.per100.kcal)} ккал</Text>
          <Macros p={tot.per100.p} f={tot.per100.f} c={tot.per100.c} style={{ color: t.accentInk, fontSize: 15 }} />
          <Text style={{ color: t.accentInk, opacity: 0.85, fontSize: 13.5 }}>
            Всё блюдо {fmt(tot.weight)} г: {fmt(tot.total.kcal)} ккал.
            {portion ? ` Порция ${fmt(portion)} г: ${fmt((tot.per100.kcal * portion) / 100)} ккал.` : ''}
          </Text>
        </Card>
      )}

      <Button title={id || back ? 'Сохранить блюдо' : 'Сохранить и добавить'} icon="check" disabled={!ok} onPress={save} />
      {!ok && !tooDense && <Muted style={{ textAlign: 'center' }}>Нужны название и хотя бы один ингредиент с весом.</Muted>}
      {!!id && <Button kind="danger" icon="trash" title="Удалить блюдо" onPress={del} />}
      {!!id && <Muted style={{ textAlign: 'center', fontSize: 13 }}>Правка не меняет уже записанное в дневнике.</Muted>}
    </ScrollView>
  );
}
