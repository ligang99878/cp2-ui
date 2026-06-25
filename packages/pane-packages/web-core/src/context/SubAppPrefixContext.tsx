'use client';

import { createContext, useContext, type ReactNode } from 'react';

const SubAppPrefixContext = createContext<string>('');

export function SubAppPrefixProvider({
  prefix,
  children,
}: {
  prefix: string;
  children: ReactNode;
}) {
  return (
    <SubAppPrefixContext.Provider value={prefix}>
      {children}
    </SubAppPrefixContext.Provider>
  );
}

export function useSubAppPrefix(): string {
  return useContext(SubAppPrefixContext);
}
