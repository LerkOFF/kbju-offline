import { BarcodeScanningResult, CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { useSQLiteContext } from 'expo-sqlite';
import React, { useRef, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { Text } from '../text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Meal } from '../format';
import { useNav } from '../nav';
import { byCode } from '../products';
import { useTheme } from '../theme';
import { Button, H2, IconButton, Muted } from '../ui';

export function Scanner({ day, meal }: { day: string; meal: Meal }) {
  const t = useTheme();
  const nav = useNav();
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const [perm, request] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const busy = useRef(false);

  const onScan = async ({ data }: BarcodeScanningResult) => {
    if (busy.current) return;
    const code = (data || '').trim();
    if (!/^\d{8,14}$/.test(code)) return;
    busy.current = true;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    const found = await byCode(db, code);
    if (found.length) nav.replace({ name: 'grams', day, meal, product: found[0] });
    else nav.replace({ name: 'custom', day, meal, code });
  };

  if (!perm) return <View style={{ flex: 1, backgroundColor: '#000' }} />;

  if (!perm.granted) {
    return (
      <View key="ask" style={{ flex: 1, padding: 24, gap: 16, justifyContent: 'center' }}>
        <H2>Нужен доступ к камере</H2>
        <Muted>Камера нужна только для того, чтобы прочитать штрихкод на упаковке. Снимки никуда не сохраняются и не отправляются.</Muted>
        {perm.canAskAgain ? (
          <Button title="Разрешить камеру" onPress={request} />
        ) : (
          <Button title="Открыть настройки" onPress={() => Linking.openSettings()} />
        )}
        <Button kind="soft" title="Назад" onPress={nav.pop} />
      </View>
    );
  }

  // Отдельный корень с ключом и несхлопываемая обёртка: иначе на Android при смене экрана
  // «нужен доступ» на камеру React Native падает с IndexOutOfBoundsException при вставке видов
  return (
    <View key="camera" collapsable={false} style={{ flex: 1, backgroundColor: '#000' }}>
      <View collapsable={false} style={StyleSheet.absoluteFill}>
      <CameraView
        style={{ flex: 1 }}
        facing="back"
        enableTorch={torch}
        barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }}
        onBarcodeScanned={onScan}
      />
      </View>
      <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]} pointerEvents="none">
        <View style={{ width: '78%', aspectRatio: 1.6, borderWidth: 3, borderColor: '#fff', borderRadius: 24, opacity: 0.9 }} />
      </View>
      <View style={{ position: 'absolute', top: insets.top + 8, left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between' }}>
        <IconButton name="close" label="Закрыть" onPress={nav.pop} bg="rgba(0,0,0,.45)" color="#fff" />
        <IconButton name="flash" label="Фонарик" onPress={() => setTorch((v) => !v)} bg={torch ? t.accent : 'rgba(0,0,0,.45)'} color="#fff" />
      </View>
      <View style={{ position: 'absolute', bottom: insets.bottom + 32, left: 24, right: 24, backgroundColor: 'rgba(0,0,0,.55)', borderRadius: 16, padding: 14 }}>
        <Text style={{ color: '#fff', fontSize: 15, textAlign: 'center' }}>Наведите камеру на штрихкод упаковки</Text>
      </View>
    </View>
  );
}
