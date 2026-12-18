import z from "zod";

const hexColorSchema = z.string().regex(/^#[0-9A-Fa-f]{6}$/);

export const mapConfigSchema = z.object({
  markerDataSourceIds: z.array(z.string()),
  membersDataSourceId: z.string().nullish(),
  // Marker layer colours live in the map view config ("markerColors" there);
  // migrated out of the map config by the marker_colors_to_view migration.
  placedMarkerColors: z.record(z.string(), hexColorSchema).optional(),
  folderColors: z.record(z.string(), hexColorSchema).optional(),
  turfColor: hexColorSchema.optional(),
  // Area fill opacity 0-100, for areas without their own opacity
  turfOpacityPct: z.number().int().min(0).max(100).optional(),
});

export type MapConfig = z.infer<typeof mapConfigSchema>;

export const mapSchema = z.object({
  id: z.string(),
  name: z.string(),
  organisationId: z.string(),
  imageUrl: z.string().nullish(),
  infoContent: z.string().nullish(),
  config: mapConfigSchema,
  createdAt: z.date(),
});

export type Map = z.infer<typeof mapSchema>;
