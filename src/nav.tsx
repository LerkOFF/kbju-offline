import React, { createContext, useContext } from 'react';
import type { Meal } from './format';
import type { Product } from './products';
import type { Entry } from './userDb';

export type Tab = 'diary' | 'search' | 'profile';

// Экраны поверх вкладок: простой стек, кнопка «Назад» снимает верхний
export type Route =
  | { name: 'add'; day: string; meal: Meal }
  | { name: 'grams'; day: string; meal: Meal; product: Product; entry?: Entry }
  | { name: 'scan'; day: string; meal: Meal }
  | { name: 'custom'; day: string; meal: Meal; code?: string; draft?: string; id?: number; back?: boolean }
  | { name: 'recipe'; day: string; meal: Meal; draft?: string; id?: number; back?: boolean }
  | { name: 'create'; day: string; meal: Meal; draft?: string; back?: boolean }
  | { name: 'mine'; day: string; meal: Meal };

export type Nav = {
  tab: Tab;
  setTab: (t: Tab) => void;
  push: (r: Route) => void;
  replace: (r: Route) => void;
  pop: () => void;
  popToTabs: () => void;
  day: string;
  setDay: (d: string) => void;
  version: number; // растёт после каждой правки дневника, экраны перечитывают данные
  bump: () => void;
  // короткое сообщение внизу, по желанию с действием «Вернуть»
  toast: (text: string, action?: { title: string; run: () => void }) => void;
};

export const NavContext = createContext<Nav | null>(null);

export function useNav() {
  const v = useContext(NavContext);
  if (!v) throw new Error('useNav вне NavContext');
  return v;
}

export function NavProvider({ value, children }: { value: Nav; children: React.ReactNode }) {
  return <NavContext.Provider value={value}>{children}</NavContext.Provider>;
}
