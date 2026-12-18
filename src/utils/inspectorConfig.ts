import { v4 as uuidv4 } from "uuid";
import {
  type ColumnDef,
  type ColumnMetadata,
  ColumnSemanticType,
  ColumnType,
  type DefaultInspectorConfig,
} from "@/models/DataSource";
import { ColumnDisplayFormat, type InspectorItem } from "@/models/shared";
import type { InspectorDataSourceConfig } from "@/models/InspectorDataSourceConfig";

// Every field present, as in a saved config row
type DefaultInspectorDataSourceConfig = {
  [K in keyof InspectorDataSourceConfig]-?: InspectorDataSourceConfig[K];
};

// Object columns (multi-selects, linked records) display as comma-joined
// lists, so only truly empty columns are excluded from the defaults
const SKIPPED_COLUMN_TYPES = new Set([ColumnType.Empty]);

/**
 * Derive a default list of inspector items from a data source's column definitions
 * and metadata. Columns of type Empty are excluded. Display format is
 * inferred from ColumnType and ColumnSemanticType.
 */
export function deriveInspectorItems(
  columnDefs: ColumnDef[],
  columnMetadata: ColumnMetadata[],
): InspectorItem[] {
  const metaByName = new Map(columnMetadata.map((m) => [m.name, m]));
  return columnDefs
    .filter((col) => !SKIPPED_COLUMN_TYPES.has(col.type))
    .map((col) => {
      let displayFormat: ColumnDisplayFormat;
      if (col.type === ColumnType.Number) {
        const sem = metaByName.get(col.name)?.semanticType;
        displayFormat =
          sem === ColumnSemanticType.Percentage01 ||
          sem === ColumnSemanticType.Percentage0100
            ? ColumnDisplayFormat.Percentage
            : ColumnDisplayFormat.Number;
      } else {
        displayFormat = ColumnDisplayFormat.Text;
      }
      return { type: "column" as const, name: col.name, displayFormat };
    });
}

/**
 * Build a default inspector config for a data source, deriving items and layout
 * from column definitions. Spreads any `defaultInspectorConfig` from the data source.
 */
export function buildDefaultInspectorConfig({
  dataSourceId,
  mapViewId,
  position,
  dataSource,
}: {
  dataSourceId: string;
  mapViewId: string;
  position: number;
  dataSource:
    | {
        name: string;
        columnDefs: ColumnDef[];
        columnMetadata: ColumnMetadata[];
        defaultInspectorConfig?: DefaultInspectorConfig | null;
      }
    | undefined;
}): DefaultInspectorDataSourceConfig {
  const derivedItems = deriveInspectorItems(
    dataSource?.columnDefs ?? [],
    dataSource?.columnMetadata ?? [],
  );
  const derivedLayout = derivedItems.length > 4 ? "twoColumn" : null;

  return {
    id: uuidv4(),
    dataSourceId,
    mapViewId,
    position,
    name: dataSource?.name || "Data Source",
    description: null,
    icon: null,
    screenshotUrl: null,
    color: null,
    items: derivedItems,
    layout: derivedLayout,
    ...dataSource?.defaultInspectorConfig,
  };
}
