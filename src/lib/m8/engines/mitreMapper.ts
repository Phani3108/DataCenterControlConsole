import type { AnomalyFinding, MitreMapping } from "../types";

/**
 * Maps a finding to MITRE ATT&CK tactic/technique + a D3FEND
 * countermeasure recommendation. Hand-coded mapping table; the agents can
 * still override.
 */
const BY_FINDING_PREFIX: Record<string, Omit<MitreMapping, "findingId">> = {
  cred: {
    tacticId: "TA0006", tacticName: "Credential Access",
    techniqueId: "T1110", techniqueName: "Brute Force / Credential Stuffing",
    countermeasureId: "D3-MFA", countermeasureName: "Multi-Factor Authentication",
    cite_ids: ["mitre-attack-v15", "mitre-d3fend-v0-15", "aws-guardduty-arch-2024"],
  },
  priv: {
    tacticId: "TA0004", tacticName: "Privilege Escalation",
    techniqueId: "T1098", techniqueName: "Account Manipulation",
    countermeasureId: "D3-PA", countermeasureName: "Privileged Account Monitoring",
    cite_ids: ["mitre-attack-v15", "mitre-d3fend-v0-15", "nist-csf-2-0"],
  },
  exfil: {
    tacticId: "TA0010", tacticName: "Exfiltration",
    techniqueId: "T1041", techniqueName: "Exfiltration Over C2 Channel",
    countermeasureId: "D3-NTA", countermeasureName: "Network Traffic Analysis",
    cite_ids: ["mitre-attack-v15", "mitre-d3fend-v0-15", "verizon-dbir-2024"],
  },
  physical: {
    tacticId: "TA0001", tacticName: "Initial Access",
    techniqueId: "T1078", techniqueName: "Valid Accounts",
    countermeasureId: "D3-AL", countermeasureName: "Authentication Logging",
    cite_ids: ["mitre-attack-v15", "mitre-d3fend-v0-15", "nist-sp-800-207-zero-trust"],
  },
  agent: {
    tacticId: "TA0011", tacticName: "Command and Control",
    techniqueId: "T1567", techniqueName: "Exfiltration Over Web Service",
    countermeasureId: "D3-OAM", countermeasureName: "Outbound Traffic Filtering",
    cite_ids: ["mitre-attack-v15", "mitre-d3fend-v0-15", "ms-ai-soc-research-2024"],
  },
};

export function mapFindingsToMitre(findings: AnomalyFinding[]): MitreMapping[] {
  return findings.map((f) => {
    const suffix = f.id.split("-").pop() ?? "";
    const tmpl = BY_FINDING_PREFIX[suffix] ?? BY_FINDING_PREFIX.cred;
    return { findingId: f.id, ...tmpl };
  });
}
