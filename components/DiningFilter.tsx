'use client';

import { createContext, useContext, type ReactNode } from 'react';

const DiningHidden = createContext(false);

/** The root layout asks the Brain, and every component below it can read the answer. */
export function DiningFilter({ hidden, children }: { hidden: boolean; children: ReactNode }) {
  return <DiningHidden.Provider value={hidden}>{children}</DiningHidden.Provider>;
}

export const useDiningHidden = () => useContext(DiningHidden);
