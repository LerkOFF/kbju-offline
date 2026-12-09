import { useSQLiteContext } from 'expo-sqlite';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, Text, TextInput, View } from 'react-native';
import { fmt, Meal, mealByTime } from '../format';
import { useNav } from '../nav';
import { isBarcode, Product, searchProducts } from '../products';
import { radius, useTheme } from '../theme';
import { Button, Icon, IconButton, Macros, Muted, Row, tap } from '../ui';
import { userDb } from '../userDb';

// Поиск продукта: и экран «Добавить в приём пищи», и вкладка «Поиск»
export function AddFood({ day, meal, asTab }: { day: string; meal?: Meal; asTab?: boolean }) {
  const t = useTheme();
  const nav = useNav();
  const db = useSQLiteContext();
  const [q, setQ] = useState('');
  const [found, setFound] = useState<Product[] | null>(null);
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

  return (
    <View style={{ flex: 1 }}>
      <View style={{ paddingHorizontal: 16, paddingTop: 8, gap: 12 }}>
        <Row style={{ alignItems: 'center' }}>
          {!asTab && <IconButton name="left" label="Назад" onPress={nav.pop} />}
          <Text style={{ color: t.ink, fontSize: 22, fontWeight: '800', flex: 1 }}>{asTab ? 'Продукты' : meal}</Text>
          <IconButton name="scan" label="Сканировать штрихкод" bg={t.accent} color={t.accentInk} onPress={() => nav.push({ name: 'scan', day, meal: target })} />
        </Row>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: t.surface, borderRadius: radius.field, paddingHorizontal: 14, borderWidth: 1, borderColor: t.line }}>
          <Icon name="search" color={t.muted} size={20} />
          <TextInput
            ref={input}
            accessibilityLabel="Поиск продукта"
            value={q}
            onChangeText={setQ}
            placeholder="Геркулес, молоко 2,5, штрихкод"
            placeholderTextColor={t.muted}
            autoFocus={!asTab}
            autoCorrect={false}
            returnKeyType="search"
            style={{ flex: 1, color: t.ink, fontSize: 17, minHeight: 50 }}
          />
          {q ? <IconButton name="close" label="Очистить" onPress={() => {
                // у контролируемого поля на Android пустое значение иногда не доезжает, чистим и само поле
                input.current?.clear();
                setQ('');
              }} /> : null}
        </View>
        {!q && (
          <Row>
            <Button style={{ flex: 1, minHeight: 46 }} kind="soft" icon="book" title="Мои продукты" onPress={() => nav.push({ name: 'mine', day, meal: target })} />
            <Button style={{ flex: 1, minHeight: 46 }} kind="soft" icon="plus" title="Создать" onPress={() => nav.push({ name: 'create', day, meal: target })} />
          </Row>
        )}
        {asTab && !q && <Muted>Нажмите на продукт, чтобы записать его в «{target}» за сегодня.</Muted>}
      </View>
      <FlatList
        data={list}
        keyExtractor={(p, i) => `${p.key}-${i}`}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 16, gap: 8, paddingBottom: 40 }}
        ListHeaderComponent={!found && recent.length ? <Muted style={{ marginBottom: 4 }}>Недавние</Muted> : undefined}
        ListEmptyComponent={
          <View style={{ gap: 12, paddingTop: 8 }}>
            <Muted>
              {found
                ? isBarcode(q)
                  ? 'Такого штрихкода нет в базе. Добавьте продукт сами, данные возьмите с этикетки.'
                  : 'Ничего не нашли. Попробуйте короче, например «кур» или «рис», или добавьте продукт сами.'
                : 'Начните вводить название. Можно часть слова, жирность через запятую или точку, штрихкод.'}
            </Muted>
            {found && (
              <Button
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
        renderItem={({ item: p }) => (
          <Pressable
            onPress={() => pick(p)}
            style={({ pressed }) => ({ backgroundColor: t.surface, borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.7 : 1 })}
          >
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={{ color: t.ink, fontSize: 15.5, fontWeight: '600' }} numberOfLines={2}>
                {p.name}
              </Text>
              <Muted style={{ fontSize: 13 }} numberOfLines={1}>
                {[p.recipe ? 'моё блюдо' : p.source === 'custom' ? 'мой продукт' : p.brand || (p.source === 'generic' ? 'без марки' : ''), p.qty].filter(Boolean).join(' · ')}
              </Muted>
              <Macros p={p.p} f={p.f} c={p.c} />
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={{ color: t.ink, fontSize: 17, fontWeight: '800' }}>{fmt(p.kcal)}</Text>
              <Muted style={{ fontSize: 12 }}>ккал/100 г</Muted>
            </View>
          </Pressable>
        )}
      />
    </View>
  );
}
