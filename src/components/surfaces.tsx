"use client";

import { createContext, useContext } from "react";
import { STANDARD_SURFACES, type SurfaceInfo } from "@/lib/surfaces";

type Value = { surfaces: SurfaceInfo[]; /** quelle tra cui un atleta può scegliere */ offered: string[] };

const SurfacesContext = createContext<Value>({
  surfaces: STANDARD_SURFACES,
  offered: STANDARD_SURFACES.map((s) => s.key),
});

export function SurfacesProvider({ value, children }: { value: Value; children: React.ReactNode }) {
  return <SurfacesContext value={value}>{children}</SurfacesContext>;
}

export function useSurfaces() {
  return useContext(SurfacesContext);
}
