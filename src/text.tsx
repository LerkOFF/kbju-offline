import React from 'react';
import { Platform, Text as RNText, TextInput as RNTextInput, StyleSheet, TextProps } from 'react-native';

// Округлый шрифт Nunito: на Android жирность выбирается файлом шрифта, а не fontWeight
const FAMILY: Record<string, string> = {
  '400': 'Nunito_400Regular',
  '500': 'Nunito_500Medium',
  '600': 'Nunito_600SemiBold',
  '700': 'Nunito_700Bold',
  '800': 'Nunito_800ExtraBold',
  '900': 'Nunito_900Black',
};

export function family(weight?: string | number) {
  const w = weight === 'bold' ? '700' : weight === undefined || weight === 'normal' ? '400' : String(weight);
  return FAMILY[w] || FAMILY['400'];
}

export function Text({ style, ...rest }: TextProps) {
  const w = StyleSheet.flatten(style)?.fontWeight;
  return <RNText {...rest} style={[style, { fontFamily: family(w), fontWeight: undefined }]} />;
}

// У цифровой клавиатуры iPhone нет клавиши «Готово»: iOS показывает над ней системную полоску с этой кнопкой
const NUMERIC = new Set(['number-pad', 'decimal-pad', 'numeric', 'phone-pad']);

// в React 19 ref приходит обычным свойством
export function TextInput({ style, ...rest }: React.ComponentProps<typeof RNTextInput>) {
  const w = StyleSheet.flatten(style)?.fontWeight;
  const done = Platform.OS === 'ios' && NUMERIC.has(rest.keyboardType || '') ? 'Готово' : undefined;
  return <RNTextInput inputAccessoryViewButtonLabel={done} {...rest} style={[style, { fontFamily: family(w), fontWeight: undefined }]} />;
}
