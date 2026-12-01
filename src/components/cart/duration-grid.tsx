"use client";

import { createContext, useContext } from "react";
import type { DurationGrid } from "@/lib/pricing";

// Admin › Paramètres duration coefficients, passed down once by the site layout.
const DurationGridContext = createContext<DurationGrid>([]);

export function DurationGridProvider({ grid, children }: { grid: DurationGrid; children: React.ReactNode }) {
  return <DurationGridContext value={grid}>{children}</DurationGridContext>;
}

export function useDurationGrid(): DurationGrid {
  return useContext(DurationGridContext);
}
