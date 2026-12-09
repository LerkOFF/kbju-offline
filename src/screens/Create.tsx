import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import type { Meal } from '../format';
import { useNav } from '../nav';
import { useTheme } from '../theme';
import { Icon, IconButton, IconName, Muted, Row, tap } from '../ui';

// Что создать: продукт с этикетки или своё блюдо из ингредиентов
export function Create({ day, meal, draft, back }: { day: string; meal: Meal; draft?: string; back?: boolean }) {
  const t = useTheme();
  const nav = useNav();
  const Item = ({ icon, title, text, onPress }: { icon: IconName; title: string; text: string; onPress: () => void }) => (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => ({ backgroundColor: t.surface, borderRadius: 20, padding: 18, flexDirection: 'row', gap: 14, alignItems: 'center', opacity: pressed ? 0.75 : 1 })}
    >
      <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: t.accent2, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} color={t.accent} />
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={{ color: t.ink, fontSize: 17, fontWeight: '700' }}>{title}</Text>
        <Muted style={{ fontSize: 13.5 }}>{text}</Muted>
      </View>
      <Icon name="right" color={t.muted} size={20} />
    </Pressable>
  );
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
      <Row style={{ alignItems: 'center' }}>
        <IconButton name="left" label="Назад" onPress={nav.pop} />
        <Text style={{ color: t.ink, fontSize: 20, fontWeight: '800', flex: 1 }}>Создать</Text>
      </Row>
      <Item
        icon="pot"
        title="Своё блюдо"
        text="Пирог, суп, салат по своему рецепту. Добавьте ингредиенты с весом, КБЖУ на 100 г посчитаем сами."
        onPress={() => nav.replace({ name: 'recipe', day, meal, draft, back })}
      />
      <Item
        icon="tag"
        title="Продукт"
        text="Товар, которого нет в базе. Калорийность, белки, жиры и углеводы на 100 г перепишите с этикетки."
        onPress={() => nav.replace({ name: 'custom', day, meal, draft })}
      />
      <Muted>Всё созданное хранится только на телефоне, находится в поиске и лежит в разделе «Мои продукты».</Muted>
    </ScrollView>
  );
}
