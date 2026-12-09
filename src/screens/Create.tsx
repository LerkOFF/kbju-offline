import React from 'react';
import { ScrollView, View } from 'react-native';
import { Text } from '../text';
import type { Meal } from '../format';
import { useNav } from '../nav';
import { radius, shadow, useTheme } from '../theme';
import { Header, Icon, IconName, Muted, Press, tap } from '../ui';

// Что создать: продукт с этикетки или своё блюдо из ингредиентов
export function Create({ day, meal, draft, back }: { day: string; meal: Meal; draft?: string; back?: boolean }) {
  const t = useTheme();
  const nav = useNav();
  const Item = ({ icon, title, text, onPress }: { icon: IconName; title: string; text: string; onPress: () => void }) => (
    <Press
      accessibilityRole="button"
      onPress={() => {
        tap();
        onPress();
      }}
      style={[{ backgroundColor: t.surface, borderRadius: radius.card, padding: 18, flexDirection: 'row', gap: 14, alignItems: 'center' }, shadow(t, 0.8)]}
    >
      <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: icon === 'pot' ? t.accent2 : t.lav2, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} color={icon === 'pot' ? t.accent : t.lav} size={28} />
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={{ color: t.ink, fontSize: 18, fontWeight: '900' }}>{title}</Text>
        <Muted style={{ fontSize: 13.5 }}>{text}</Muted>
      </View>
      <Icon name="right" color={t.muted} size={20} />
    </Press>
  );
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
      <Header title="Создать" sub="То, чего нет в базе" onBack={nav.pop} />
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
