import { useSQLiteContext } from 'expo-sqlite';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { fmt, Meal, mealByTime } from '../format';
import { useNav } from '../nav';
import { isBarcode, Product, searchProducts } from '../products';
import { Text, TextInput } from '../text';
import { radius, shadow, useTheme } from '../theme';
import { Button, Header, Icon, IconButton, Macros, Muted, Press, Row, SwipeRow, tap } from '../ui';
import { userDb } from '../userDb';

// Поиск продукта: и экран «Добавить в приём пищи», и вкладка «Продукты»
export function AddFood({ day, meal, asTab }: { day: string; meal?: Meal; asTab?: boolean }) {
  const t = useTheme();
  const nav = useNav();
  const db = useSQLiteContext();
  const [q, setQ] = useState('');
  const [found, setFound] = useState<Product[] | null>(null);
  const [focus, setFocus] = useState(false);
  const seq = useRef(0);
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const target = meal || mealByTime();
  const recent = useMemo(() => userDb.recent(), [nav.version]);

  useEffect(() => {
    const id = ++seq.current;
    if (!q.trim()) {
      setFound(null);
      return;
    }
    const timer = setTimeout(() => {
      searchProducts(db, q)
        .then((r) => id === seq.current && setFound(r))
        .catch(() => id === seq.current && setFound([]));
    }, 120);
    return () => clearTimeout(timer);
  }, [q, db]);

  const list = found ?? recent;
  const pick = (p: Product) => {
    tap();
    nav.push({ name: 'grams', day, meal: target, product: p });
  };
  // свайп вправо: сразу записать порцию или 100 г, без экрана веса
  const quickAdd = (p: Product) => {
    const portion = p.portion || (p.source === 'custom' ? userDb.customById(Number(p.key.slice(7)))?.portion : undefined);
    const g = portion || 100;
    const id = userDb.addEntry(day, target, p, g);
    nav.bump();
    nav.toast(`${fmt(g)} г в «${target}»`, {
      title: 'Вернуть',
      run: () => {
        userDb.deleteEntry(id);
        nav.bump();
      },
    });
  };

  return (
    <View style={{ flex: 1 }}>
      <View style={{ paddingHorizontal: 16, paddingTop: 8, gap: 12 }}>
        <Header
          title={asTab ? 'Продукты' : meal || 'Добавить'}
          sub={asTab ? `Запишем в «${target}» за сегодня` : undefined}
          onBack={asTab ? undefined : nav.pop}
          right={<IconButton name="scan" label="Сканировать штрихкод" bg={t.accent} color={t.accentInk} size={48} onPress={() => nav.push({ name: 'scan', day, meal: target })} />}
        />
        <View
          style={[
            { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: t.surface, borderRadius: 26, paddingLeft: 16, paddingRight: 6, borderWidth: 1.5, borderColor: focus ? t.accent : 'transparent' },
            shadow(t, 0.8),
          ]}
        >
          <Icon name="search" color={focus ? t.accent : t.muted} size={21} />
          <TextInput
            ref={input}
            accessibilityLabel="Поиск продукта"
            value={q}
            onChangeText={setQ}
            onFocus={() => setFocus(true)}
            onBlur={() => setFocus(false)}
            placeholder="Геркулес, молоко 2,5, штрихкод"
            placeholderTextColor={t.muted}
            selectionColor={t.accent}
            autoFocus={!asTab}
            autoCorrect={false}
            returnKeyType="search"
            style={{ flex: 1, color: t.ink, fontSize: 17, fontWeight: '600', minHeight: 54 }}
          />
          {q ? (
            <IconButton
              name="close"
              label="Очистить"
              size={40}
              onPress={() => {
                // у контролируемого поля на Android пустое значение иногда не доезжает, чистим и само поле
                input.current?.clear();
                setQ('');
              }}
            />
          ) : null}
        </View>
        {!q && (
          <Row>
            <Button style={{ flex: 1, minHeight: 48 }} kind="soft" icon="book" title="Мои продукты" onPress={() => nav.push({ name: 'mine', day, meal: target })} />
            <Button style={{ flex: 1, minHeight: 48 }} kind="soft" icon="plus" title="Создать" onPress={() => nav.push({ name: 'create', day, meal: target })} />
          </Row>
        )}
      </View>
      <FlatList
        data={list}
        keyExtractor={(p, i) => `${p.key}-${i}`}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: asTab ? 130 : 40 }}
        ListHeaderComponent={
          list.length ? (
            <Row style={{ alignItems: 'center', marginBottom: 2 }}>
              <Text style={{ color: t.ink, fontSize: 15, fontWeight: '800', flex: 1 }}>{found ? `Нашли ${list.length}` : 'Недавние'}</Text>
              <Muted style={{ fontSize: 12.5 }}>смахните вправо - записать сразу</Muted>
            </Row>
          ) : undefined
        }
        ListEmptyComponent={
          <View style={{ gap: 14, paddingTop: 12, alignItems: 'center' }}>
            <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: t.accent2, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={found ? 'sparkle' : 'search'} color={t.accent} size={32} />
            </View>
            <Muted style={{ textAlign: 'center', paddingHorizontal: 12 }}>
              {found
                ? isBarcode(q)
                  ? 'Такого штрихкода нет в базе. Добавьте продукт сами, данные возьмите с этикетки.'
                  : 'Ничего не нашли. Попробуйте короче, например «кур» или «рис», или добавьте продукт сами.'
                : 'Начните вводить название. Можно часть слова, жирность через запятую или точку, штрихкод.'}
            </Muted>
            {found && (
              <Button
                style={{ alignSelf: 'stretch' }}
                kind="soft"
                icon="plus"
                title={isBarcode(q) ? 'Свой продукт' : 'Создать продукт или блюдо'}
                onPress={() =>
                  nav.push(isBarcode(q) ? { name: 'custom', day, meal: target, code: q.trim() } : { name: 'create', day, meal: target, draft: q.trim() })
                }
              />
            )}
          </View>
        }
        ListFooterComponent={
          found && found.length ? (
            <Button style={{ marginTop: 8 }} kind="soft" icon="plus" title="Нет нужного? Создать" onPress={() => nav.push({ name: 'create', day, meal: target, draft: q.trim() })} />
          ) : undefined
        }
        renderItem={({ item: p, index }) => (
          <Animated.View entering={index < 10 ? FadeInDown.delay(index * 30).duration(240) : undefined}>
            <SwipeRow left={{ icon: 'plus', title: p.portion ? 'Порция' : '100 г', color: t.accent, onAction: () => quickAdd(p) }}>
              <Press
                accessibilityRole="button"
                accessibilityLabel={`${p.name}, ${fmt(p.kcal)} ккал на 100 г`}
                accessibilityHint="Смахните вправо, чтобы сразу записать"
                onPress={() => pick(p)}
                style={[{ backgroundColor: t.surface, borderRadius: radius.row, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }, shadow(t, 0.5)]}
              >
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={{ color: t.ink, fontSize: 15.5, fontWeight: '800' }} numberOfLines={2}>
                    {p.name}
                  </Text>
                  <Muted style={{ fontSize: 13 }} numberOfLines={1}>
                    {[p.recipe ? 'моё блюдо' : p.source === 'custom' ? 'мой продукт' : p.brand || (p.source === 'generic' ? 'без марки' : ''), p.qty].filter(Boolean).join(' · ')}
                  </Muted>
                  <Macros p={p.p} f={p.f} c={p.c} />
                </View>
                <View style={{ alignItems: 'center', backgroundColor: t.accent2, borderRadius: 16, paddingHorizontal: 10, paddingVertical: 6, minWidth: 64 }}>
                  <Text style={{ color: t.accent, fontSize: 18, fontWeight: '900' }}>{fmt(p.kcal)}</Text>
                  <Text style={{ color: t.accent, opacity: 0.8, fontSize: 11, fontWeight: '700' }}>ккал/100г</Text>
                </View>
              </Press>
            </SwipeRow>
          </Animated.View>
        )}
      />
    </View>
  );
}
