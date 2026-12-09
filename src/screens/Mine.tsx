import React, { useMemo, useState } from 'react';
import { Alert, FlatList, View } from 'react-native';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';
import { fmt, Meal } from '../format';
import { useNav } from '../nav';
import type { Product } from '../products';
import { Text } from '../text';
import { radius, shadow, useTheme } from '../theme';
import { Button, Header, Icon, IconButton, Macros, Muted, Press, Segmented, SwipeRow, tap } from '../ui';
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
  const remove = (p: Product) =>
    Alert.alert(p.recipe ? 'Удалить блюдо?' : 'Удалить продукт?', `«${p.name}» пропадёт из поиска. Уже записанное в дневнике останется.`, [
      { text: 'Отмена', style: 'cancel' },
      {
        text: 'Удалить',
        style: 'destructive',
        onPress: () => {
          userDb.deleteCustom(id(p));
          nav.bump();
          nav.toast(`«${p.name}» удалено`);
        },
      },
    ]);

  return (
    <View style={{ flex: 1 }}>
      <View style={{ paddingHorizontal: 16, paddingTop: 8, gap: 12 }}>
        <Header title="Мои продукты" onBack={nav.pop} />
        <Segmented
          label="Что показать"
          items={[
            { id: 'recipe', title: `Блюда · ${recipes.length}` },
            { id: 'product', title: `Продукты · ${products.length}` },
          ]}
          value={kind}
          onChange={setKind}
        />
      </View>
      <FlatList
        data={list}
        keyExtractor={(p) => p.key}
        contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 40 }}
        ListHeaderComponent={
          <View style={{ gap: 10, marginBottom: 4 }}>
            <Button
              kind="soft"
              icon="plus"
              title={kind === 'recipe' ? 'Новое блюдо' : 'Новый продукт'}
              onPress={() => nav.push(kind === 'recipe' ? { name: 'recipe', day, meal, back: true } : { name: 'custom', day, meal, back: true })}
            />
            {list.length > 0 && <Muted style={{ fontSize: 13, textAlign: 'center' }}>Смахните вправо, чтобы записать, влево, чтобы удалить</Muted>}
          </View>
        }
        ListEmptyComponent={
          <View style={{ alignItems: 'center', gap: 10, paddingTop: 24, paddingHorizontal: 12 }}>
            <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: t.accent2, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={kind === 'recipe' ? 'pot' : 'tag'} color={t.accent} size={34} />
            </View>
            <Muted style={{ textAlign: 'center' }}>
              {kind === 'recipe'
                ? 'Здесь будут ваши блюда: пирог, суп, запеканка по своему рецепту. Добавьте ингредиенты, и КБЖУ посчитается само.'
                : 'Здесь будут продукты, которых нет в базе: переписанные с этикетки или найденные по неизвестному штрихкоду.'}
            </Muted>
          </View>
        }
        renderItem={({ item: p, index }) => (
          <Animated.View entering={FadeInDown.delay(Math.min(index, 8) * 40).duration(260)} layout={LinearTransition}>
            <SwipeRow
              left={{ icon: 'plus', title: 'Записать', color: t.accent, onAction: () => nav.push({ name: 'grams', day, meal, product: p }) }}
              right={{ icon: 'trash', title: 'Удалить', color: t.danger, onAction: () => remove(p) }}
            >
              <Press
                accessibilityRole="button"
                accessibilityLabel={`Изменить ${p.name}`}
                onPress={() => {
                  tap();
                  edit(p);
                }}
                style={[{ backgroundColor: t.surface, borderRadius: radius.row, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }, shadow(t, 0.6)]}
              >
                <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: p.recipe ? t.accent2 : t.lav2, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name={p.recipe ? 'pot' : 'tag'} color={p.recipe ? t.accent : t.lav} size={22} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ color: t.ink, fontSize: 16, fontWeight: '800' }} numberOfLines={2}>
                    {p.name}
                  </Text>
                  <Muted style={{ fontSize: 13 }} numberOfLines={1}>
                    {[`${fmt(p.kcal)} ккал/100 г`, p.portion ? `порция ${fmt(p.portion)} г` : p.brand, p.qty].filter(Boolean).join(' · ')}
                  </Muted>
                  <Macros p={p.p} f={p.f} c={p.c} />
                </View>
                <IconButton name="plus" label={`Записать ${p.name}`} bg={t.accent} color={t.accentInk} size={40} onPress={() => nav.push({ name: 'grams', day, meal, product: p })} />
              </Press>
            </SwipeRow>
          </Animated.View>
        )}
      />
    </View>
  );
}
