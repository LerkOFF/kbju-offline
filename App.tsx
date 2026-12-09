import { Nunito_400Regular, Nunito_500Medium, Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold, Nunito_900Black, useFonts } from '@expo-google-fonts/nunito';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Keyboard, Platform, Pressable, useWindowDimensions, View } from 'react-native';
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler';
import Animated, { FadeIn, FadeInDown, FadeInRight, FadeOutDown, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { dayKey, mealByTime } from './src/format';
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
import { Text } from './src/text';
import { shadow, useTheme } from './src/theme';
import { bump, Icon, IconName, Press, tap } from './src/ui';

const TABS: { id: Tab; title: string; icon: IconName }[] = [
  { id: 'diary', title: 'Дневник', icon: 'book' },
  { id: 'search', title: 'Продукты', icon: 'search' },
  { id: 'profile', title: 'Норма', icon: 'heart' },
];

function Loading() {
  const t = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: t.bg, gap: 12 }}>
      <ActivityIndicator color={t.accent} size="large" />
    </View>
  );
}

type Toast = { id: number; text: string; action?: { title: string; run: () => void } };

// Плавающее меню-«таблетка»: подсветка переезжает под выбранную вкладку
function TabBar({ tab, onTab, onPlus }: { tab: Tab; onTab: (t: Tab) => void; onPlus: () => void }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [w, setW] = useState(0);
  const i = TABS.findIndex((x) => x.id === tab);
  const cell = w / TABS.length;
  const x = useSharedValue(0);
  useEffect(() => {
    x.value = withSpring(i * cell, { damping: 18, stiffness: 220 });
  }, [i, cell, x]);
  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 16, right: 16, bottom: Math.max(insets.bottom, 12) + 4, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View
        onLayout={(e) => setW(e.nativeEvent.layout.width - 14)}
        style={[{ flex: 1, flexDirection: 'row', backgroundColor: t.glass, borderRadius: 34, padding: 6, height: 68, borderWidth: 1, borderColor: t.line }, shadow(t, 1.6)]}
      >
        {w > 0 && <Animated.View style={[{ position: 'absolute', top: 6, bottom: 6, left: 6, width: cell, borderRadius: 28, backgroundColor: t.accent2 }, pill]} />}
        {TABS.map((it) => {
          const on = tab === it.id;
          return (
            <Pressable
              key={it.id}
              accessibilityRole="tab"
              accessibilityLabel={it.title}
              accessibilityState={{ selected: on }}
              onPress={() => {
                tap();
                onTab(it.id);
              }}
              style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 1 }}
            >
              <Icon name={it.icon} color={on ? t.accent : t.muted} size={22} width={on ? 2.4 : 2} />
              <Text style={{ color: on ? t.accent : t.muted, fontSize: 11.5, fontWeight: on ? '800' : '700' }}>{it.title}</Text>
            </Pressable>
          );
        })}
      </View>
      <Press
        accessibilityRole="button"
        accessibilityLabel="Записать еду"
        scaleTo={0.88}
        onPress={() => {
          bump();
          onPlus();
        }}
        style={[{ width: 68, height: 68, borderRadius: 34, backgroundColor: t.accent, alignItems: 'center', justifyContent: 'center' }, shadow(t, 2)]}
      >
        <Icon name="plus" color={t.accentInk} size={30} width={2.6} />
      </Press>
    </View>
  );
}

// «Назад» свайпом от левого края, как в приложениях iPhone. На Android это делает системный жест (BackHandler)
function EdgeBack({ enabled, onBack, children }: { enabled: boolean; onBack: () => void; children: React.ReactNode }) {
  const { width } = useWindowDimensions();
  const x = useSharedValue(0);
  const pan = usePanGesture({
    enabled: Platform.OS === 'ios' && enabled,
    hitSlop: { left: 0, width: 24 },
    activeOffsetX: 10,
    failOffsetY: [-20, 20],
    onUpdate: (e) => {
      'worklet';
      x.value = Math.max(0, e.translationX);
    },
    onDeactivate: (e) => {
      'worklet';
      if (e.translationX > width * 0.33 || (e.velocityX > 700 && e.translationX > 40)) {
        x.value = withTiming(width, { duration: 160 }, () => {
          scheduleOnRN(onBack);
        });
      } else x.value = withSpring(0, { damping: 20, stiffness: 260 });
    },
  });
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[{ flex: 1 }, style]}>{children}</Animated.View>
    </GestureDetector>
  );
}

function Shell() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>('diary');
  const [stack, setStack] = useState<Route[]>([]);
  const [day, setDay] = useState(dayKey());
  const [version, setVersion] = useState(0);
  const [toast, setToast] = useState<Toast | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevDepth = useRef(0);
  // Клавиатура закрывает низ экрана (окно во весь экран и на Android): подсказка «Вернуть» встаёт над ней.
  // iOS присылает события до появления клавиатуры, Android только после
  const [kb, setKb] = useState(0);
  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (e) => setKb(e.endCoordinates.height));
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setKb(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const pop = useCallback(() => setStack((s) => s.slice(0, -1)), []);
  const showToast = useCallback((text: string, action?: Toast['action']) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), text, action });
    toastTimer.current = setTimeout(() => setToast(null), 4500);
  }, []);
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
      toast: showToast,
    }),
    [tab, day, version, pop, showToast]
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
  // вперёд экран въезжает справа, назад и между вкладками просто проявляется
  const forward = stack.length > prevDepth.current;
  useEffect(() => {
    prevDepth.current = stack.length;
  }, [stack.length]);

  let screen: React.ReactNode;
  if (top?.name === 'add') screen = <AddFood day={top.day} meal={top.meal} />;
  else if (top?.name === 'grams') screen = <Grams day={top.day} meal={top.meal} product={top.product} entry={top.entry} />;
  else if (top?.name === 'scan') screen = <Scanner day={top.day} meal={top.meal} />;
  else if (top?.name === 'custom') screen = <CustomProduct day={top.day} meal={top.meal} code={top.code} draft={top.draft} id={top.id} back={top.back} />;
  else if (top?.name === 'recipe') screen = <Recipe day={top.day} meal={top.meal} draft={top.draft} id={top.id} back={top.back} />;
  else if (top?.name === 'create') screen = <Create day={top.day} meal={top.meal} draft={top.draft} back={top.back} />;
  else if (top?.name === 'mine') screen = <Mine day={top.day} meal={top.meal} />;
  else if (tab === 'diary') screen = <Diary />;
  else if (tab === 'search') screen = <AddFood day={dayKey()} asTab />;
  else screen = <Profile />;
  // ключ на каждый экран: у вкладок своя прокрутка, у экрана в стеке своё состояние
  const key = top ? `s${stack.length}-${top.name}` : tab;

  return (
    <NavProvider value={nav}>
      <StatusBar style={fullScreen ? 'light' : 'auto'} />
      <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: fullScreen ? 0 : insets.top }}>
        <Animated.View key={key} entering={top && forward ? FadeInRight.duration(240) : FadeIn.duration(200)} style={{ flex: 1 }}>
          <EdgeBack enabled={!!top} onBack={pop}>
            {screen}
          </EdgeBack>
        </Animated.View>
        {!top && (
          <TabBar
            tab={tab}
            onTab={(x) => {
              setTab(x);
              if (x === 'diary') setDay(dayKey());
            }}
            onPlus={() => {
              const d = tab === 'diary' ? day : dayKey();
              setStack([{ name: 'add', day: d, meal: mealByTime() }]);
            }}
          />
        )}
        {toast && (
          <Animated.View
            key={toast.id}
            entering={FadeInDown.springify().damping(16)}
            exiting={FadeOutDown.duration(180)}
            style={[
              { position: 'absolute', left: 16, right: 16, bottom: kb ? kb + 12 : (top ? 16 : 96) + Math.max(insets.bottom, 12), backgroundColor: t.ink, borderRadius: 22, paddingLeft: 18, paddingRight: 8, minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 10 },
              shadow(t, 1.5),
            ]}
          >
            <Text style={{ color: t.bg, fontSize: 15, fontWeight: '700', flex: 1 }}>{toast.text}</Text>
            {toast.action && (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  tap();
                  toast.action?.run();
                  setToast(null);
                }}
                style={{ paddingHorizontal: 14, height: 40, borderRadius: 20, backgroundColor: t.accent, flexDirection: 'row', alignItems: 'center', gap: 6 }}
              >
                <Icon name="undo" color={t.accentInk} size={17} />
                <Text style={{ color: t.accentInk, fontSize: 14.5, fontWeight: '800' }}>{toast.action.title}</Text>
              </Pressable>
            )}
          </Animated.View>
        )}
      </View>
    </NavProvider>
  );
}

export default function App() {
  const [fonts] = useFonts({ Nunito_400Regular, Nunito_500Medium, Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold, Nunito_900Black });
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        {!fonts ? (
          <Loading />
        ) : (
          <Suspense fallback={<Loading />}>
            {/* Имя файла с версией базы: новая версия приложения скопирует свежую базу, старая останется нетронутой до удаления */}
            <SQLiteProvider databaseName={`products-${PRODUCTS_VERSION}.db`} assetSource={{ assetId: require('./assets/products.db') }} useSuspense>
              <Shell />
            </SQLiteProvider>
          </Suspense>
        )}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
