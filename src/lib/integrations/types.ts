/**
 * Integrations — types + registry.
 *
 * The frontend lets the user enter API keys and URLs for every external
 * service the platform talks to (Anthropic, FastAPI, Ember, EIA).
 * Credentials are stored in browser localStorage by default; the
 * platform also accepts the same values via .env on the backend, with
 * frontend-entered values taking precedence on a per-request basis.
 *
 * Secrets are sent over the wire only when:
 *   1. The user explicitly clicks "Test connection"  (→ /api/integrations/<id>/test)
 *   2. The user runs an agent debate                 (→ /api/agents/<path>, headers)
 *
 * Secrets are NEVER persisted server-side, NEVER logged, and NEVER
 * appear in URLs or query strings.
 */

export type IntegrationId =
  | "anthropic"
  | "fastapi"
  | "ember"
  | "eia"
  | "postgres"
  | "redis"
  | "object-store"
  | "smtp"
  | "slack";

export type IntegrationCategory =
  | "ai-platform"
  | "backend"
  | "data-feed"
  | "database"
  | "cache"
  | "storage"
  | "messaging"
  | "deploy";

export type FieldKind = "text" | "url" | "secret" | "model" | "toggle";

export interface IntegrationField {
  /** Stable id within the integration ("apiKey", "url", etc). */
  id: string;
  /** Human label. */
  label: string;
  /** Input render hint. */
  kind: FieldKind;
  /** Optional placeholder shown in the input. */
  placeholder?: string;
  /** Optional default value (e.g. model name). */
  defaultValue?: string;
  /** Whether the field is required for the integration to be considered "configured". */
  required: boolean;
  /** The matching .env key name, if any — shown in the UI as the backend fallback. */
  envName?: string;
  /** For secret fields, never log or render; mask by default. */
  secret?: boolean;
  /** Helper text shown below the field. */
  help?: string;
}

export interface IntegrationDefinition {
  id: IntegrationId;
  /** Display name. */
  name: string;
  /** One-line summary. */
  description: string;
  /** Category for grouping in UI. */
  category: IntegrationCategory;
  /** Where the docs live. */
  docsUrl?: string;
  /** Fields the user can fill in. */
  fields: IntegrationField[];
  /** Whether this integration is required for the platform to function at all. */
  required: boolean;
}

/** A single field's value — string for all kinds; "true"/"false" for toggles. */
export type IntegrationValues = Record<string, string>;

export interface TestResult {
  ok: boolean;
  message: string;
  /** Latency in ms for the test call. */
  latencyMs?: number;
  /** Optional structured detail (model name, status, etc) the UI can render. */
  detail?: Record<string, string | number | boolean>;
  /** ISO timestamp of when the test completed. */
  timestamp: string;
}

export interface IntegrationState {
  values: IntegrationValues;
  /** Last test result; undefined = never tested. */
  lastTest?: TestResult;
}

export interface IntegrationsBundle {
  /** Schema version for forward compatibility. */
  version: 1;
  /** Per-integration state. */
  byId: Partial<Record<IntegrationId, IntegrationState>>;
  /** When the bundle was last written. */
  updatedAt: string;
}

export const INTEGRATIONS_STORAGE_KEY = "dct.integrations.v1";

/** Header names used to forward FE-stored creds to the backend per-request. */
export const INTEGRATION_HEADERS = {
  anthropicKey: "x-anthropic-key",
  anthropicOpus: "x-anthropic-opus-model",
  anthropicSonnet: "x-anthropic-sonnet-model",
  fastapiUrl: "x-fastapi-url",
  mockAgents: "x-mock-agents",
  emberKey: "x-ember-api-key",
  eiaKey: "x-eia-api-key",
} as const;
