import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, BackHandler, Pressable, Text, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { dayKey } from './src/format';
import { Nav, NavProvider, Route, Tab } from './src/nav';
import { PRODUCTS_VERSION } from './src/productsVersion';
import { AddFood } from './src/screens/AddFood';
import { Create } from './src/screens/Create';
import { CustomProduct } from './src/screens/CustomProduct';
import { Diary } from './src/screens/Diary';
import { Grams } from './src/screens/Grams';
import { Mine } from './src/screens/Mine';
import { Profile } from './src/screens/Profile';
import { Recipe } from './src/screens/Recipe';
import { Scanner } from './src/screens/Scanner';
import { useTheme } from './src/theme';
import { Icon, IconName, tap } from './src/ui';

const TABS: { id: Tab; title: string; icon: IconName }[] = [
  { id: 'diary', title: 'Дневник', icon: 'book' },
  { id: 'search', title: 'Продукты', icon: 'search' },
  { id: 'profile', title: 'Норма', icon: 'user' },
];

function Loading() {
  const t = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: t.bg, gap: 12 }}>
      <ActivityIndicator color={t.accent} size="large" />
      <Text style={{ color: t.muted }}>Готовим базу продуктов…</Text>
    </View>
  );
}

function Shell() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>('diary');
  const [stack, setStack] = useState<Route[]>([]);
  const [day, setDay] = useState(dayKey());
  const [version, setVersion] = useState(0);

  const pop = useCallback(() => setStack((s) => s.slice(0, -1)), []);
  const nav: Nav = useMemo(
    () => ({
      tab,
      setTab,
      push: (r) => setStack((s) => [...s, r]),
      replace: (r) => setStack((s) => [...s.slice(0, -1), r]),
      pop,
      popToTabs: () => setStack([]),
      day,
      setDay,
      version,
      bump: () => setVersion((v) => v + 1),
    }),
    [tab, day, version, pop]
  );

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(t.bg).catch(() => {});
  }, [t.bg]);

  // Системная кнопка «Назад»: сначала закрывает экраны поверх, потом возвращает на дневник
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (stack.length) {
        pop();
        return true;
      }
      if (tab !== 'diary') {
        setTab('diary');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [stack.length, tab, pop]);

  const top = stack[stack.length - 1];
  const fullScreen = top?.name === 'scan';

  let screen: React.ReactNode;
  if (top?.name === 'add') screen = <AddFood key={stack.length} day={top.day} meal={top.meal} />;
  else if (top?.name === 'grams') screen = <Grams key={stack.length} day={top.day} meal={top.meal} product={top.product} entry={top.entry} />;
  else if (top?.name === 'scan') screen = <Scanner key={stack.length} day={top.day} meal={top.meal} />;
  else if (top?.name === 'custom') screen = <CustomProduct key={stack.length} day={top.day} meal={top.meal} code={top.code} draft={top.draft} id={top.id} back={top.back} />;
  else if (top?.name === 'recipe') screen = <Recipe key={stack.length} day={top.day} meal={top.meal} draft={top.draft} id={top.id} back={top.back} />;
  else if (top?.name === 'create') screen = <Create key={stack.length} day={top.day} meal={top.meal} draft={top.draft} back={top.back} />;
  else if (top?.name === 'mine') screen = <Mine key={stack.length} day={top.day} meal={top.meal} />;
  // ключи нужны, чтобы вкладки не делили один ScrollView и его прокрутку
  else if (tab === 'diary') screen = <Diary key="diary" />;
  else if (tab === 'search') screen = <AddFood key="search" day={dayKey()} asTab />;
  else screen = <Profile key="profile" />;

  return (
    <NavProvider value={nav}>
      <StatusBar style={fullScreen ? 'light' : 'auto'} />
      <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: fullScreen ? 0 : insets.top }}>
        <View style={{ flex: 1 }}>{screen}</View>
        {!top && (
          <View style={{ flexDirection: 'row', backgroundColor: t.surface, borderTopWidth: 1, borderTopColor: t.line, paddingBottom: insets.bottom }}>
            {TABS.map((x) => {
              const on = tab === x.id;
              return (
                <Pressable
                  key={x.id}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                  onPress={() => {
                    tap();
                    setTab(x.id);
                    if (x.id === 'diary') setDay(dayKey());
                  }}
                  style={{ flex: 1, alignItems: 'center', paddingTop: 10, paddingBottom: 8, gap: 3 }}
                >
                  <View style={{ paddingHorizontal: 18, paddingVertical: 4, borderRadius: 16, backgroundColor: on ? t.accent2 : 'transparent' }}>
                    <Icon name={x.icon} color={on ? t.accent : t.muted} size={22} />
                  </View>
                  <Text style={{ color: on ? t.accent : t.muted, fontSize: 12.5, fontWeight: on ? '700' : '500' }}>{x.title}</Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </View>
    </NavProvider>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <Suspense fallback={<Loading />}>
        {/* Имя файла с версией базы: новая версия приложения скопирует свежую базу, старая останется нетронутой до удаления */}
        <SQLiteProvider databaseName={`products-${PRODUCTS_VERSION}.db`} assetSource={{ assetId: require('./assets/products.db') }} useSuspense>
          <Shell />
        </SQLiteProvider>
      </Suspense>
    </SafeAreaProvider>
  );
}
