import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  FadeIn,
  LinearTransition,
  measure,
  scrollTo,
  SharedValue,
  useAnimatedRef,
  useAnimatedStyle,
  useFrameCallback,
  useScrollOffset,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { dayKey, dayLabel, fmt, fromKey, Meal, MEALS, shiftDay } from '../format';
import { useNav } from '../nav';
import { Text } from '../text';
import { radius, shadow, useTheme } from '../theme';
import { bump, done, GradientCard, Icon, IconButton, IconName, MacroBar, Macros, Muted, Press, Ring, Row, SwipeRow, tap } from '../ui';
import { Entry, ofGrams, userDb } from '../userDb';

const MEAL_ICON: Record<Meal, IconName> = { Завтрак: 'sunrise', Обед: 'sun', Перекус: 'apple', Ужин: 'moon' };
const WD = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? 'Доброй ночи' : h < 11 ? 'Доброе утро' : h < 17 ? 'Добрый день' : 'Добрый вечер';
}

const monday = (k: string) => shiftDay(k, -((fromKey(k).getDay() + 6) % 7));

// Общие значения перетаскивания: где палец, какая карточка под ним, где лежат карточки
type Dnd = {
  active: SharedValue<boolean>;
  x: SharedValue<number>;
  y: SharedValue<number>;
  grabY: SharedValue<number>;
  startX: SharedValue<number>;
  hover: SharedValue<number>;
  top: SharedValue<number>;
  height: SharedValue<number>;
  scroll: SharedValue<number>;
  cards: SharedValue<{ y: number; h: number }[]>;
};

function hoverAt(d: Dnd, absY: number) {
  'worklet';
  const cy = absY - d.top.value + d.scroll.value;
  const cards = d.cards.value;
  for (let i = 0; i < cards.length; i++) {
    const c = cards[i];
    if (c && cy >= c.y - 8 && cy <= c.y + c.h + 8) return i;
  }
  return -1;
}

// Полоска недели: свайп влево и вправо листает недели, нажатие выбирает день
function WeekStrip({ day, onDay }: { day: string; onDay: (d: string) => void }) {
  const t = useTheme();
  const nav = useNav();
  const today = dayKey();
  const start = monday(day);
  const days = Array.from({ length: 7 }, (_, i) => shiftDay(start, i));
  const kcal = useMemo(() => userDb.daysBetween(days[0], days[6]), [start, nav.version]);
  const dx = useSharedValue(0);
  const go = useCallback(
    (dir: number) => {
      const next = shiftDay(day, dir * 7);
      if (dir > 0 && monday(next) > today) return;
      tap();
      onDay(next > today ? today : next);
    },
    [day, today, onDay]
  );
  const pan = usePanGesture({
    activeOffsetX: [-14, 14],
    failOffsetY: [-12, 12],
    onUpdate: (e) => {
      'worklet';
      dx.value = e.translationX * 0.5;
    },
    onDeactivate: (e) => {
      'worklet';
      if (e.translationX < -50) scheduleOnRN(go, 1);
      else if (e.translationX > 50) scheduleOnRN(go, -1);
      dx.value = withSpring(0, { damping: 16 });
    },
  });
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: dx.value }] }));
  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[{ flexDirection: 'row', gap: 6 }, slide]}>
        {days.map((d, i) => {
          const on = d === day;
          const future = d > today;
          const has = (kcal[d] || 0) > 0;
          return (
            <Pressable
              key={d}
              disabled={future}
              accessibilityRole="button"
              accessibilityLabel={dayLabel(d)}
              accessibilityState={{ selected: on }}
              onPress={() => {
                tap();
                onDay(d);
              }}
              style={[
                { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 20, gap: 2, backgroundColor: on ? t.accent : t.surface, opacity: future ? 0.4 : 1 },
                on && shadow(t, 1),
                d === today && !on && { borderWidth: 1.5, borderColor: t.accent + '66' },
              ]}
            >
              <Text style={{ color: on ? t.accentInk : t.muted, fontSize: 12, fontWeight: '700' }}>{WD[i]}</Text>
              <Text style={{ color: on ? t.accentInk : t.ink, fontSize: 17, fontWeight: '900' }}>{fromKey(d).getDate()}</Text>
              <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: has ? (on ? t.accentInk : t.accent) : 'transparent' }} />
            </Pressable>
          );
        })}
      </Animated.View>
    </GestureDetector>
  );
}

function EntryFace({ e, lifted }: { e: Entry; lifted?: boolean }) {
  const t = useTheme();
  const x = ofGrams(e, e.grams);
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingHorizontal: 14, borderRadius: radius.row, backgroundColor: lifted ? t.surface : t.bg }, lifted && shadow(t, 2.5)]}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: t.ink, fontSize: 15.5, fontWeight: '700' }} numberOfLines={2}>
          {e.name}
          {e.brand ? <Text style={{ color: t.muted, fontWeight: '500' }}> · {e.brand}</Text> : null}
        </Text>
        <Muted style={{ fontSize: 13 }}>
          {fmt(e.grams)} г · <Macros p={x.p} f={x.f} c={x.c} style={{ fontSize: 13 }} />
        </Muted>
      </View>
      <Text style={{ color: t.ink, fontSize: 17, fontWeight: '900' }}>{fmt(x.kcal)}</Text>
    </View>
  );
}

// Запись: нажать - изменить, свайп - удалить или повторить, удержать - перетащить в другой приём пищи
function EntryRow({ e, dnd, dragging, onStart, onDrop }: { e: Entry; dnd: Dnd; dragging: boolean; onStart: (e: Entry) => void; onDrop: (e: Entry, to: number) => void }) {
  const t = useTheme();
  const nav = useNav();
  const pan = usePanGesture({
    activateAfterLongPress: 380,
    onActivate: (ev) => {
      'worklet';
      dnd.x.value = ev.absoluteX;
      dnd.y.value = ev.absoluteY;
      dnd.startX.value = ev.absoluteX;
      dnd.grabY.value = ev.y;
      dnd.hover.value = hoverAt(dnd, ev.absoluteY);
      dnd.active.value = true;
      scheduleOnRN(onStart, e);
    },
    onUpdate: (ev) => {
      'worklet';
      dnd.x.value = ev.absoluteX;
      dnd.y.value = ev.absoluteY;
      const h = hoverAt(dnd, ev.absoluteY);
      if (h !== dnd.hover.value) {
        dnd.hover.value = h;
        if (h >= 0) scheduleOnRN(tap);
      }
    },
    onDeactivate: (ev) => {
      'worklet';
      const to = ev.canceled ? -1 : dnd.hover.value;
      dnd.active.value = false;
      dnd.hover.value = -1;
      scheduleOnRN(onDrop, e, to);
    },
  });
  const del = () => {
    userDb.deleteEntry(e.id);
    nav.bump();
    nav.toast(`«${e.name}» удалено`, {
      title: 'Вернуть',
      run: () => {
        userDb.restoreEntry(e);
        nav.bump();
      },
    });
  };
  const again = () => {
    const id = userDb.copyEntry(e);
    nav.bump();
    nav.toast(`Ещё ${fmt(e.grams)} г записано`, {
      title: 'Вернуть',
      run: () => {
        userDb.deleteEntry(id);
        nav.bump();
      },
    });
  };
  return (
    <Animated.View layout={LinearTransition.springify().damping(18)} entering={FadeIn.duration(220)} style={{ opacity: dragging ? 0.3 : 1 }}>
      <SwipeRow left={{ icon: 'copy', title: 'Ещё раз', color: t.lav, onAction: again }} right={{ icon: 'trash', title: 'Удалить', color: t.danger, onAction: del }}>
        <GestureDetector gesture={pan}>
          <Press
            accessibilityRole="button"
            accessibilityLabel={`${e.name}, ${fmt(e.grams)} г`}
            accessibilityHint="Свайп влево удаляет, вправо записывает ещё раз, удержание переносит в другой приём пищи"
            scaleTo={0.98}
            onPress={() => {
              tap();
              nav.push({ name: 'grams', day: e.day, meal: e.meal, entry: e, product: { key: e.product_key, source: 'generic', code: e.code, name: e.name, brand: e.brand, qty: '', cat: '', kcal: e.kcal, p: e.p, f: e.f, c: e.c } });
            }}
          >
            <EntryFace e={e} />
          </Press>
        </GestureDetector>
      </SwipeRow>
    </Animated.View>
  );
}

// Карточка приёма пищи: подсвечивается, когда над ней держат запись
function MealCard({ meal, index, items, dnd, dragId, onStart, onDrop, onAdd, onPlace }: { meal: Meal; index: number; items: Entry[]; dnd: Dnd; dragId: number | null; onStart: (e: Entry) => void; onDrop: (e: Entry, to: number) => void; onAdd: () => void; onPlace: (i: number, y: number, h: number) => void }) {
  const t = useTheme();
  const sum = items.reduce((s, e) => s + ofGrams(e, e.grams).kcal, 0);
  const lit = useAnimatedStyle(() => {
    const on = dnd.active.value && dnd.hover.value === index;
    return {
      borderColor: withTiming(on ? t.accent : 'transparent', { duration: 140 }),
      transform: [{ scale: withSpring(on ? 1.02 : 1, { damping: 16 }) }],
    };
  });
  return (
    <Animated.View
      onLayout={(e) => onPlace(index, e.nativeEvent.layout.y, e.nativeEvent.layout.height)}
      layout={LinearTransition.springify().damping(18)}
      style={[{ backgroundColor: t.surface, borderRadius: radius.card, padding: 14, gap: 8, borderWidth: 2 }, shadow(t, 0.7), lit]}
    >
      <Row style={{ alignItems: 'center', paddingLeft: 2 }}>
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: t.accent2, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={MEAL_ICON[meal]} color={t.accent} size={21} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: t.ink, fontSize: 18, fontWeight: '900' }}>{meal}</Text>
          <Muted style={{ fontSize: 13 }}>{items.length ? `${fmt(sum)} ккал` : 'пока пусто'}</Muted>
        </View>
        <IconButton name="plus" label={`Добавить в ${meal}`} bg={t.accent} color={t.accentInk} size={40} onPress={onAdd} />
      </Row>
      {items.map((e) => (
        <EntryRow key={e.id} e={e} dnd={dnd} dragging={dragId === e.id} onStart={onStart} onDrop={onDrop} />
      ))}
      {!items.length && dragId !== null && (
        <View style={{ borderWidth: 1.5, borderStyle: 'dashed', borderColor: t.accent + '88', borderRadius: radius.row, paddingVertical: 14, alignItems: 'center' }}>
          <Muted style={{ color: t.accent, fontWeight: '700' }}>Отпустите здесь</Muted>
        </View>
      )}
    </Animated.View>
  );
}

export function Diary() {
  const t = useTheme();
  const nav = useNav();
  const { day } = nav;
  const entries = useMemo(() => userDb.entries(day), [day, nav.version]);
  const { n, kind } = useMemo(() => userDb.norm(), [nav.version]);
  const [tip, setTip] = useState(() => !userDb.get('tipGestures', false));
  const [drag, setDrag] = useState<Entry | null>(null);
  const today = dayKey();

  const total = entries.reduce(
    (s, e) => {
      const x = ofGrams(e, e.grams);
      return { kcal: s.kcal + x.kcal, p: s.p + x.p, f: s.f + x.f, c: s.c + x.c };
    },
    { kcal: 0, p: 0, f: 0, c: 0 }
  );
  const left = n.kcal - Math.round(total.kcal);

  // перетаскивание записей между приёмами пищи
  const ref = useAnimatedRef<Animated.ScrollView>();
  const scroll = useScrollOffset(ref);
  const dnd: Dnd = {
    active: useSharedValue(false),
    x: useSharedValue(0),
    y: useSharedValue(0),
    grabY: useSharedValue(0),
    startX: useSharedValue(0),
    hover: useSharedValue(-1),
    top: useSharedValue(0),
    height: useSharedValue(0),
    scroll,
    cards: useSharedValue<{ y: number; h: number }[]>([]),
  };
  // где лежат карточки: копим в обычном массиве и отдаём целиком, иначе соседние замеры затирают друг друга
  const places = useRef<{ y: number; h: number }[]>([]);
  const onPlace = useCallback(
    (i: number, y: number, h: number) => {
      places.current[i] = { y, h };
      dnd.cards.value = places.current.slice();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  // пока держат запись: где список на экране, и у края он сам прокручивается
  useFrameCallback(() => {
    if (!dnd.active.value) return;
    const m = measure(ref);
    if (m) {
      dnd.top.value = m.pageY;
      dnd.height.value = m.height;
    }
    const y = dnd.y.value - dnd.top.value;
    let step = 0;
    if (y < 110) step = -Math.min(14, (110 - y) / 6);
    else if (y > dnd.height.value - 190) step = Math.min(14, (y - (dnd.height.value - 190)) / 6);
    if (step) {
      scrollTo(ref, 0, Math.max(0, dnd.scroll.value + step), false);
      dnd.hover.value = hoverAt(dnd, dnd.y.value);
    }
  });

  const onStart = useCallback((e: Entry) => {
    bump();
    setDrag(e);
  }, []);
  const onDrop = useCallback(
    (e: Entry, to: number) => {
      setDrag(null);
      const meal = MEALS[to];
      if (!meal || meal === e.meal) return;
      userDb.moveEntry(e.id, meal);
      userDb.set('tipGestures', true);
      setTip(false);
      done();
      nav.bump();
      nav.toast(`Перенесено в «${meal}»`, {
        title: 'Вернуть',
        run: () => {
          userDb.moveEntry(e.id, e.meal);
          nav.bump();
        },
      });
    },
    [nav]
  );

  const ghost = useAnimatedStyle(() => ({
    transform: [{ translateX: (dnd.x.value - dnd.startX.value) * 0.9 }, { translateY: dnd.y.value - dnd.top.value - dnd.grabY.value }, { scale: 1.04 }, { rotate: '-1.5deg' }],
  }));

  // свайп по карточке итогов листает дни
  const hx = useSharedValue(0);
  const goDay = useCallback(
    (dir: number) => {
      const next = shiftDay(day, dir);
      if (next > today) return;
      tap();
      nav.setDay(next);
    },
    [day, today, nav]
  );
  const heroPan = usePanGesture({
    activeOffsetX: [-20, 20],
    failOffsetY: [-12, 12],
    onUpdate: (e) => {
      'worklet';
      hx.value = e.translationX * 0.35;
    },
    onDeactivate: (e) => {
      'worklet';
      if (e.translationX < -60) scheduleOnRN(goDay, 1);
      else if (e.translationX > 60) scheduleOnRN(goDay, -1);
      hx.value = withSpring(0, { damping: 15 });
    },
  });
  const heroSlide = useAnimatedStyle(() => ({ transform: [{ translateX: hx.value }] }));

  return (
    <View style={{ flex: 1 }}>
      <Animated.ScrollView ref={ref} scrollEnabled={!drag} showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 130 }}>
        <Row style={{ alignItems: 'flex-end' }}>
          <View style={{ flex: 1 }}>
            <Muted style={{ fontWeight: '700' }}>{greeting()}</Muted>
            <Text style={{ color: t.ink, fontSize: 30, fontWeight: '900', letterSpacing: -0.6 }}>{dayLabel(day)}</Text>
          </View>
          {day !== today && (
            <Press
              accessibilityRole="button"
              onPress={() => {
                tap();
                nav.setDay(today);
              }}
              style={{ paddingHorizontal: 14, height: 38, borderRadius: 19, backgroundColor: t.accent2, justifyContent: 'center' }}
            >
              <Text style={{ color: t.accent, fontWeight: '800', fontSize: 14 }}>К сегодня</Text>
            </Press>
          )}
        </Row>

        <WeekStrip day={day} onDay={nav.setDay} />

        <GestureDetector gesture={heroPan}>
          <Animated.View style={heroSlide}>
            <GradientCard>
              <Animated.View key={day} entering={FadeIn.duration(260)} style={{ flexDirection: 'row', alignItems: 'center', gap: 18 }}>
                <Ring value={total.kcal} max={n.kcal} size={142} stroke={15}>
                  <Text style={{ color: t.heroInk, fontSize: 30, fontWeight: '900', letterSpacing: -0.5 }}>{fmt(total.kcal)}</Text>
                  <Text style={{ color: t.heroInk, opacity: 0.65, fontSize: 12.5, fontWeight: '700' }}>из {fmt(n.kcal)} ккал</Text>
                </Ring>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ color: t.heroInk, opacity: 0.7, fontSize: 14, fontWeight: '700' }}>{left >= 0 ? 'Осталось' : 'Сверх нормы'}</Text>
                  <Text style={{ color: left >= 0 ? t.heroInk : t.danger, fontSize: 38, fontWeight: '900', letterSpacing: -1 }}>{fmt(Math.abs(left))}</Text>
                  <Text style={{ color: t.heroInk, opacity: 0.7, fontSize: 14, fontWeight: '700' }}>ккал</Text>
                </View>
              </Animated.View>
              <Row>
                <MacroBar label="Белки" value={total.p} max={n.p} color={t.prot} />
                <MacroBar label="Жиры" value={total.f} max={n.f} color={t.fat} />
                <MacroBar label="Углеводы" value={total.c} max={n.c} color={t.carb} />
              </Row>
              {kind === 'default' && (
                <Pressable accessibilityRole="button" onPress={() => nav.setTab('profile')} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Icon name="sparkle" color={t.accent} size={18} />
                  <Text style={{ color: t.accent, fontWeight: '800', fontSize: 14, flex: 1 }}>Норма {fmt(n.kcal)} ккал для примера. Подобрать свою</Text>
                  <Icon name="right" color={t.accent} size={18} />
                </Pressable>
              )}
            </GradientCard>
          </Animated.View>
        </GestureDetector>

        {tip && entries.length > 0 && (
          <Animated.View entering={FadeIn} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: t.lav2, borderRadius: 20, padding: 12, paddingLeft: 14 }}>
            <Icon name="sparkle" color={t.lav} size={20} />
            <Text style={{ color: t.ink, fontSize: 13.5, fontWeight: '600', flex: 1, lineHeight: 19 }}>
              Запись можно смахнуть: влево - удалить, вправо - съесть ещё раз. Удержите и перетащите в другой приём пищи.
            </Text>
            <IconButton
              name="close"
              label="Понятно"
              size={34}
              bg={t.surface}
              onPress={() => {
                userDb.set('tipGestures', true);
                setTip(false);
              }}
            />
          </Animated.View>
        )}

        {MEALS.map((meal, i) => (
          <MealCard
            key={meal}
            meal={meal}
            index={i}
            items={entries.filter((e) => e.meal === meal)}
            dnd={dnd}
            dragId={drag?.id ?? null}
            onStart={onStart}
            onDrop={onDrop}
            onAdd={() => nav.push({ name: 'add', day, meal })}
            onPlace={onPlace}
          />
        ))}
      </Animated.ScrollView>

      {drag && (
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 30, right: 30, top: 0 }, ghost]}>
          <EntryFace e={drag} lifted />
        </Animated.View>
      )}
    </View>
  );
}
