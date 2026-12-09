import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { fmt, Meal } from '../format';
import { useNav } from '../nav';
import type { Product } from '../products';
import { useTheme } from '../theme';
import { Button, Chip, Chips, IconButton, Macros, Muted, Row } from '../ui';
import { userDb } from '../userDb';

// Мои продукты и блюда: правка, удаление, быстрое добавление в дневник
export function Mine({ day, meal }: { day: string; meal: Meal }) {
  const t = useTheme();
  const nav = useNav();
  const recipes = useMemo(() => userDb.listCustom('recipe'), [nav.version]);
  const products = useMemo(() => userDb.listCustom('product'), [nav.version]);
  const [kind, setKind] = useState<'recipe' | 'product'>(recipes.length || !products.length ? 'recipe' : 'product');
  const list = kind === 'recipe' ? recipes : products;
  const id = (p: Product) => Number(p.key.slice(7));
  const edit = (p: Product) => nav.push(p.recipe ? { name: 'recipe', day, meal, id: id(p) } : { name: 'custom', day, meal, id: id(p) });

  return (
    <View style={{ flex: 1 }}>
      <View style={{ paddingHorizontal: 16, paddingTop: 8, gap: 12 }}>
        <Row style={{ alignItems: 'center' }}>
          <IconButton name="left" label="Назад" onPress={nav.pop} />
          <Text style={{ color: t.ink, fontSize: 22, fontWeight: '800', flex: 1 }}>Мои продукты</Text>
        </Row>
        <Chips>
          <Chip title={`Блюда · ${recipes.length}`} on={kind === 'recipe'} onPress={() => setKind('recipe')} />
          <Chip title={`Продукты · ${products.length}`} on={kind === 'product'} onPress={() => setKind('product')} />
        </Chips>
      </View>
      <FlatList
        data={list}
        keyExtractor={(p) => p.key}
        contentContainerStyle={{ padding: 16, gap: 8, paddingBottom: 40 }}
        ListHeaderComponent={
          <Button
            style={{ marginBottom: 6 }}
            kind="soft"
            icon="plus"
            title={kind === 'recipe' ? 'Новое блюдо' : 'Новый продукт'}
            onPress={() => nav.push(kind === 'recipe' ? { name: 'recipe', day, meal, back: true } : { name: 'custom', day, meal, back: true })}
          />
        }
        ListEmptyComponent={
          <Muted>
            {kind === 'recipe'
              ? 'Здесь будут ваши блюда: пирог, суп, запеканка по своему рецепту. Добавьте ингредиенты, и КБЖУ посчитается само.'
              : 'Здесь будут продукты, которых нет в базе: переписанные с этикетки или найденные по неизвестному штрихкоду.'}
          </Muted>
        }
        renderItem={({ item: p }) => (
          <Pressable
            onPress={() => edit(p)}
            style={({ pressed }) => ({ backgroundColor: t.surface, borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.7 : 1 })}
          >
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={{ color: t.ink, fontSize: 15.5, fontWeight: '600' }} numberOfLines={2}>
                {p.name}
              </Text>
              <Muted style={{ fontSize: 13 }} numberOfLines={1}>
                {[`${fmt(p.kcal)} ккал/100 г`, p.portion ? `порция ${fmt(p.portion)} г` : p.brand, p.qty].filter(Boolean).join(' · ')}
              </Muted>
              <Macros p={p.p} f={p.f} c={p.c} />
            </View>
            <IconButton name="plus" label={`Записать ${p.name}`} bg={t.accent2} color={t.accent} onPress={() => nav.push({ name: 'grams', day, meal, product: p })} />
          </Pressable>
        )}
      />
    </View>
  );
}
