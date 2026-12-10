export * from "./colors";

export const ADMIN_ORGANISATION_NAME = "Common Knowledge";

export const DATA_RECORDS_PAGE_SIZE = 100;

// Supported date formats (date-fns tokens) offered when configuring a date column.
export const DATE_FORMAT_OPTIONS = [
  { label: "ISO Format (YYYY-MM-DD)", value: "yyyy-MM-dd" },
  { label: "UK Format (DD/MM/YYYY)", value: "dd/MM/yyyy" },
  { label: "US Format (MM/DD/YYYY)", value: "MM/dd/yyyy" },
];

// Sort options offered when configuring how a public map listing is ordered.
export const SORT_BY_OPTIONS = [
  { label: "Record name", value: "name" },
  { label: "Record date", value: "date" },
];

export const SORT_DIRECTION_OPTIONS = [
  { label: "Ascending (A–Z / oldest first)", value: "asc" },
  { label: "Descending (Z–A / newest first)", value: "desc" },
];

export const DATA_SOURCE_JOB_BATCH_SIZE = 100;

// This is smaller than the external data source
// maximum page size (e.g. Airtable = 100) to simplify
// importDataRecords / enrichDataRecords code (no pagination)
export const DATA_RECORDS_JOB_BATCH_SIZE = 100;

// Google Sheets allows 60 reads per minute per user. When a request is
// rate limited, retry after 1, 2, 4, 8, 16 then 32 seconds (Google's
// recommended exponential backoff), which spans a full quota window
export const GOOGLE_SHEETS_MAX_RETRIES = 6;
export const GOOGLE_SHEETS_MAX_BACKOFF_MILLIS = 32000;

export const DEFAULT_AUTH_REDIRECT = "/maps";

export const DEFAULT_TRIAL_PERIOD_DAYS = 30;

// Shown on the privacy policy page and in the email that announces it
export const PRIVACY_POLICY_EFFECTIVE_DATE = "21 December 2026";

export const LOGIN_CHANGE_NOTICE_SUBJECT =
  "Changes to logging in to Mapped, and to our privacy policy";
export const LOGIN_CHANGE_NOTICE_SEND_INTERVAL_MS = 500;

export const DEFAULT_ZOOM = 5;

export const DEFAULT_CUSTOM_COLOR = "#3b82f6";

// Fill opacity for areas (turfs) when neither the area nor the map sets one
export const DEFAULT_TURF_OPACITY_PCT = 30;

// Colour a category is set to when greyed out in the colour mappings
export const GREYED_OUT_COLOR = "#a3a3a3";

// Fill drawn over everything outside the focused area
export const FOCUS_MASK_COLOR = "#e5e5e5";
export const FOCUS_MASK_OPACITY = 0.85;

export const DEV_NEXT_PUBLIC_BASE_URL = "https://localhost:3000";

// In dev, public map subdomains are served through the http proxy on 3001
// (see createHttpsTunnel in server/services/urls.ts), not the https server
export const DEV_PUBLIC_MAP_BASE_URL = "http://localhost:3001";

export const DUMMY_COUNT_COLUMN = "__count";

export const ENRICHMENT_COLUMN_PREFIX = "Mapped: ";

// Free-text notes written back to the source system (e.g. Airtable) from
// the inspector, in a column created on demand like enrichment columns
export const NOTES_COLUMN = `${ENRICHMENT_COLUMN_PREFIX}Notes`;

export const GE_DATA_SOURCE_NAME = "2024 General Election Results";

// WorkOS's password policy, which its API cannot report, so keep this in
// step with Authentication settings in the WorkOS dashboard
export const PASSWORD_REQUIREMENTS =
  "At least 8 characters, and hard to guess: avoid common words, names and patterns, and don't include your email address. Passwords found in known data breaches are rejected. A few unrelated words together work well.";
export const PASSWORD_REQUIREMENTS_NOT_MET =
  "This password doesn't meet the requirements.";

// Successful REST API password checks are cached in Redis for this long,
// so polling clients don't call WorkOS on every request
export const REST_AUTH_CACHE_KEY_PREFIX = "rest_auth:";
export const REST_AUTH_CACHE_LIFETIME_SECONDS = 5 * 60;

// Carries an invitation token through the WorkOS sign up, so the callback
// route can accept the invitation once the user has an account
export const INVITATION_COOKIE_NAME = "MappedInvitation";
export const INVITATION_COOKIE_LIFETIME_SECONDS = 60 * 60;

// Query parameter for the reason a sign in was refused, on the login page
export const LOGIN_ERROR_PARAM = "error";

// Lifetime of both a magic link (to a moderated public map or a shared
// map) and the access grant it mints (see PublicMapAccessGrant and
// ShareGrant in authTypes.ts)
export const MAP_ACCESS_LIFETIME_SECONDS = 7 * 24 * 60 * 60;

// Query parameter carrying a magic link token: on a shared map's address,
// or for a moderated public map, on the embedding page (forwarded into the
// iframe by embed.js) or on the map's own subdomain
export const MAP_ACCESS_TOKEN_PARAM = "mapped_access";

// Query parameter naming which map a magic link's token is for (the map's
// host), so embed.js only forwards the token into that map's iframe when a
// page embeds several
export const PUBLIC_MAP_ACCESS_MAP_PARAM = "mapped_map";

// Query parameter embed.js adds to the iframe URL, telling the map which
// page it is embedded on (iframes cannot read their parent's URL)
export const PUBLIC_MAP_EMBED_PAGE_PARAM = "mapped_page";

// Different database derived column name because underscores get mangled by camelCase translation
export const MARKER_MATCHED_COLUMN = "mappedMatched";

export const MAX_COLUMN_KEY = "__maxColumn";

export const MAX_FILE_SIZE = 500 * 1024 * 1024; // 500MiB

// CSV files that ship with the app in resources/dataSets, used for the
// sample maps every new organisation gets. Data sources refer to them with a
// file key of `sample/<name>`.
// The migration that moved uploaded CSVs into private storage
export const CSV_PRIVATE_STORAGE_MIGRATION =
  "1790500000000_csv_private_storage";

export const SAMPLE_CSV_FILE_NAMES = ["sampleMembers.csv", "ge2024.csv"];

// MinIO hosts that are on this machine, such as the docker compose MinIO
export const LOCAL_MINIO_HOSTS = ["localhost", "127.0.0.1"];

export const NULL_UUID = "00000000-0000-0000-0000-000000000000";

export const ORGANISATION_COOKIE_NAME = "MappedOrgId";

// Special sort columns
export const SORT_BY_LOCATION = "__location";

export const TRIAL_EXPIRED_MESSAGE = "Your trial has expired.";

// Public maps reload to show the access gate when access is lost, at most
// once per interval (see errorLink in services/trpc/react.tsx)
export const ACCESS_GATE_RELOAD_KEY = "mapped_access_gate_reload";
export const ACCESS_GATE_RELOAD_INTERVAL_MS = 60_000;

// Keys whose values must never reach logs or error reports
export const SECRET_KEY_PATTERN = /password|token|secret/i;
export const REDACTED = "[redacted]";

// Parameters of the password hashing used before WorkOS (Node's scrypt
// defaults, 64 byte key), for importing the old hashes into WorkOS
export const SCRYPT_COST = 16384;
export const SCRYPT_BLOCK_SIZE = 8;
export const SCRYPT_PARALLELIZATION = 1;
export const SCRYPT_KEY_LENGTH = 64;
