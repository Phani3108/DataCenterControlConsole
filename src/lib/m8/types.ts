/**
 * M8 · SOC & Threat-Hunting — types.
 *
 * Behavioral baseline + anomaly classifier + MITRE ATT&CK mapper +
 * playbook generator. Agent runtime debates the triage decisions.
 *
 * Pattern reference: AWS GuardDuty (control-plane behavioral baselines),
 * Microsoft Azure SOC (multi-agent investigation), MITRE ATT&CK matrix
 * (tactic/technique IDs), MITRE D3FEND (countermeasure mapping), NIST
 * CSF v2.0 + NIST SP 800-207 zero trust.
 */
import type { DAMACFacility } from "@/lib/shared/types";

export type SOCEventType =
  | "iam-login"
  | "iam-key-rotate"
  | "api-control-plane"
  | "badge-physical-access"
  | "ssh-jumpbox"
  | "kvm-console"
  | "egress-flow"
  | "config-change"
  | "agent-tool-call";

export type Severity = "info" | "low" | "medium" | "high" | "critical";

export interface SOCEvent {
  id: string;
  ts: string;                       // ISO
  facilityId: string;
  type: SOCEventType;
  actor: string;                    // user / service / agent identifier
  source: string;                   // IP, badge id, agent role
  resource: string;                 // target resource id
  outcome: "success" | "failure" | "denied";
  details: Record<string, string | number | boolean>;
}

export interface BaselineProfile {
  actor: string;
  /** Observed mean events/hour for this actor over the lookback window. */
  meanRatePerHour: number;
  /** Standard deviation of rate. */
  stdRatePerHour: number;
  /** Distinct geographies seen (ISO country codes). */
  geographies: string[];
  /** Hour-of-day distribution as 24 bins normalised to 1.0. */
  hourDist: number[];
  /** Resources touched. */
  resources: string[];
}

export interface AnomalyFinding {
  id: string;
  ts: string;
  actor: string;
  events: string[];                 // SOCEvent.id[]
  /** Plain-text title shown in the alert list. */
  title: string;
  description: string;
  severity: Severity;
  /** Numeric confidence from the deterministic classifier (0..1). */
  confidence: number;
  /** Z-score of the rate that triggered the finding. */
  zScore: number;
  /** Per-finding factors. */
  factors: Record<string, number | string | boolean>;
}

export interface MitreMapping {
  findingId: string;
  /** ATT&CK Tactic id, e.g. "TA0001" (Initial Access). */
  tacticId: string;
  tacticName: string;
  /** ATT&CK Technique id, e.g. "T1078" (Valid Accounts). */
  techniqueId: string;
  techniqueName: string;
  /** D3FEND countermeasure id, e.g. "D3-MFA". */
  countermeasureId: string;
  countermeasureName: string;
  cite_ids: string[];
}

export interface PlaybookStep {
  ord: number;
  action:
    | "verify-identity-mfa"
    | "rotate-credentials"
    | "isolate-host"
    | "revoke-session"
    | "snapshot-evidence"
    | "page-oncall"
    | "open-jira"
    | "block-egress-cidr";
  target: string;                   // resource / host / actor
  /** Approved automatically vs. requires human sign-off. */
  requiresHumanApproval: boolean;
  rationale: string;
}

export interface InvestigationPlaybook {
  findingId: string;
  steps: PlaybookStep[];
  expectedDwellTimeReductionMin: number;
  cite_ids: string[];
}

export interface M8Input {
  facilityId: string;
  /** Window in hours over which to baseline + scan. */
  windowHours: number;
  /** Inject a scenario into the synthetic event stream. */
  scenario:
    | "calm"
    | "credential-stuffing"
    | "privilege-escalation"
    | "data-exfil-egress"
    | "physical-after-hours"
    | "agent-tool-misuse";
  /** How sensitive the analyzer is (0=permissive, 1=paranoid). */
  sensitivity: number;
}

export interface M8Output {
  input: M8Input;
  facility: DAMACFacility;
  events: SOCEvent[];
  baselines: BaselineProfile[];
  findings: AnomalyFinding[];
  mitre: MitreMapping[];
  playbooks: InvestigationPlaybook[];
  triageBucket: { auto: number; human: number; suppressed: number };
  blockingFlags: string[];
  generatedAt: string;
  cite_ids: string[];
}
