import type { AnomalyFinding, InvestigationPlaybook, MitreMapping, PlaybookStep } from "../types";

/**
 * Investigation playbook generator.
 *
 * Maps a finding + MITRE technique to a sequence of remediation steps.
 * Steps tagged `requiresHumanApproval` cannot be auto-executed; the
 * agent runtime must page on-call.
 *
 * Pattern reference: NIST SP 800-207 (zero-trust enforcement),
 * MITRE D3FEND countermeasure mapping.
 */
const PLAYBOOK_TEMPLATES: Record<string, (f: AnomalyFinding, m: MitreMapping) => PlaybookStep[]> = {
  T1110: (f) => [
    { ord: 1, action: "verify-identity-mfa", target: f.actor, requiresHumanApproval: false, rationale: "Force MFA challenge on next login attempt." },
    { ord: 2, action: "rotate-credentials", target: f.actor, requiresHumanApproval: false, rationale: "Cycle access keys; invalidate stolen creds if any." },
    { ord: 3, action: "block-egress-cidr", target: "source CIDR cluster from finding", requiresHumanApproval: true, rationale: "Temporarily block source IPs; human sign-off required." },
    { ord: 4, action: "snapshot-evidence", target: `events:${f.events.length}`, requiresHumanApproval: false, rationale: "Capture event chain for forensics." },
  ],
  T1098: (f) => [
    { ord: 1, action: "revoke-session", target: f.actor, requiresHumanApproval: false, rationale: "Cut active sessions." },
    { ord: 2, action: "rotate-credentials", target: f.actor, requiresHumanApproval: false, rationale: "Invalidate keys + re-issue with restricted scope." },
    { ord: 3, action: "open-jira", target: "INC-Privilege-Escalation", requiresHumanApproval: false, rationale: "Open incident ticket for IAM team." },
    { ord: 4, action: "page-oncall", target: "iam-oncall", requiresHumanApproval: true, rationale: "High-severity escalation requires human sign-off." },
  ],
  T1041: (f) => [
    { ord: 1, action: "block-egress-cidr", target: "destination CIDR from finding", requiresHumanApproval: true, rationale: "Egress to suspicious CIDR; block pending review." },
    { ord: 2, action: "isolate-host", target: f.actor, requiresHumanApproval: true, rationale: "Quarantine host until egress source identified." },
    { ord: 3, action: "snapshot-evidence", target: f.events.join(","), requiresHumanApproval: false, rationale: "Capture flow records + payload metadata." },
    { ord: 4, action: "page-oncall", target: "soc-oncall", requiresHumanApproval: true, rationale: "Critical exfiltration finding." },
  ],
  T1078: (f) => [
    { ord: 1, action: "verify-identity-mfa", target: f.actor, requiresHumanApproval: false, rationale: "Re-challenge identity for after-hours access." },
    { ord: 2, action: "open-jira", target: "INC-Physical-Access", requiresHumanApproval: false, rationale: "Cross-reference badge log with HR roster." },
    { ord: 3, action: "page-oncall", target: "facility-security", requiresHumanApproval: true, rationale: "Physical access concerns escalate to facility security." },
  ],
  T1567: (f) => [
    { ord: 1, action: "revoke-session", target: f.actor, requiresHumanApproval: false, rationale: "Halt agent session." },
    { ord: 2, action: "block-egress-cidr", target: "egress destinations from agent", requiresHumanApproval: false, rationale: "Block agent-issued destinations not on allow-list." },
    { ord: 3, action: "snapshot-evidence", target: f.events.join(","), requiresHumanApproval: false, rationale: "Capture tool-call payloads for review." },
    { ord: 4, action: "open-jira", target: "INC-Agent-Misuse", requiresHumanApproval: false, rationale: "Open ticket for AI safety review." },
  ],
};

const DEFAULT_DWELL_REDUCTION_BY_TECH: Record<string, number> = {
  T1110: 22, T1098: 38, T1041: 58, T1078: 18, T1567: 28,
};

export function buildPlaybooks(
  findings: AnomalyFinding[],
  mappings: MitreMapping[],
): InvestigationPlaybook[] {
  return findings.map((f) => {
    const m = mappings.find((mm) => mm.findingId === f.id);
    if (!m) {
      return {
        findingId: f.id,
        steps: [{ ord: 1, action: "open-jira", target: f.id, requiresHumanApproval: false, rationale: "No MITRE mapping; open ticket for human triage." }],
        expectedDwellTimeReductionMin: 5,
        cite_ids: ["nist-csf-2-0"],
      };
    }
    const tmpl = PLAYBOOK_TEMPLATES[m.techniqueId] ?? PLAYBOOK_TEMPLATES.T1078;
    return {
      findingId: f.id,
      steps: tmpl(f, m),
      expectedDwellTimeReductionMin: DEFAULT_DWELL_REDUCTION_BY_TECH[m.techniqueId] ?? 12,
      cite_ids: ["nist-csf-2-0", "mitre-d3fend-v0-15", "ms-ai-soc-research-2024"],
    };
  });
}
