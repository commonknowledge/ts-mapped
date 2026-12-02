import { atom } from "jotai";
import type { AreaSetCode } from "@/models/AreaSet";

export const hoverAreaAtom = atom<{
  areaSetCode: AreaSetCode;
  code: string;
  name: string;
  coordinates: [number, number];
} | null>(null);

export const hoverSecondaryAreaAtom = atom<{
  areaSetCode: AreaSetCode;
  code: string;
  name: string;
  coordinates: [number, number];
} | null>(null);

export interface HoverMarkerItem {
  name: string;
  /** Formatted record date, when the public map shows dates */
  date?: string;
}

/** The marker, or public map area, under the cursor: one item per record */
export const hoverMarkerAtom = atom<{
  coordinates: [number, number];
  items: HoverMarkerItem[];
} | null>(null);
