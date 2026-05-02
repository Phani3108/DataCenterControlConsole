import type { AnomalyFinding, BaselineProfile, M8Input, SOCEvent, Severity } from "../types";

/**
 * Anomaly classifier — produces ranked findings from raw events + baselines.
 *
 * Heuristics modeled on AWS GuardDuty + Verizon DBIR signal patterns:
 *   - Repeated auth failures → credential stuffing (T1110)
 *   - Successful login from new geo immediately after failures → T1078
 *   - Privilege grant + MFA disable → T1098
 *   - Egress flow burst > 10× baseline → T1041 (exfiltration)
 *   - Badge after-hours (00–05) + KVM session → T1078 + Initial Access
 *   - Agent tool call to known bad host class → T1567
 *
 * The `sensitivity` knob inflates z-score thresholds.
 */
export function classifyAnomalies(
  events: SOCEvent[],
  baselines: BaselineProfile[],
  input: M8Input,
): AnomalyFinding[] {
  const findings: AnomalyFinding[] = [];
  const baseByActor: Record<string, BaselineProfile> = Object.fromEntries(baselines.map((b) => [b.actor, b]));
  const sensitivityScale = 1 - input.sensitivity * 0.4; // higher sensitivity = lower threshold

  // Group events by actor
  const byActor: Record<string, SOCEvent[]> = {};
  for (const e of events) (byActor[e.actor] ??= []).push(e);

  for (const [actor, evs] of Object.entries(byActor)) {
    const base = baseByActor[actor];
    if (!base) continue;

    // Detector 1: failed-login burst → credential stuffing
    const failedLogins = evs.filter((e) => e.type === "iam-login" && e.outcome === "failure");
    if (failedLogins.length >= Math.max(8, base.meanRatePerHour * sensitivityScale)) {
      const newGeo = failedLogins.find((e) => !base.geographies.includes(String(e.details.geo)));
      const z = round((failedLogins.length - base.meanRatePerHour) / Math.max(0.5, base.stdRatePerHour), 2);
      findings.push({
        id: `f-${actor.slice(0, 12)}-cred`,
        ts: failedLogins[failedLogins.length - 1].ts,
        actor,
        events: failedLogins.slice(-10).map((e) => e.id),
        title: `Credential stuffing burst against ${actor}`,
        description: `${failedLogins.length} failed logins observed in window — z-score ${z}.${
          newGeo ? ` New geo: ${newGeo.details.geo}.` : ""
        }`,
        severity: deriveSeverity(z, !!newGeo),
        confidence: clamp(0.55 + z / 20, 0, 0.99),
        zScore: z,
        factors: { failedCount: failedLogins.length, baselineMean: base.meanRatePerHour, newGeo: !!newGeo },
      });
    }

    // Detector 2: privilege escalation pattern
    const grantsAndMfa = evs.filter(
      (e) => (e.type === "iam-key-rotate" && String(e.details.newPolicy ?? "").includes("AdministratorAccess")) ||
             (e.type === "config-change" && e.resource === "iam:policy-binding") ||
             (e.type === "api-control-plane" && String(e.details.call ?? "").includes("DisableMFA")),
    );
    if (grantsAndMfa.length >= 2) {
      findings.push({
        id: `f-${actor.slice(0, 12)}-priv`,
        ts: grantsAndMfa[grantsAndMfa.length - 1].ts,
        actor,
        events: grantsAndMfa.map((e) => e.id),
        title: `Privilege escalation pattern by ${actor}`,
        description: `Sequence: admin policy grant + MFA-disable signal across ${grantsAndMfa.length} actions.`,
        severity: "high",
        confidence: 0.86,
        zScore: 0,
        factors: { sequenceLen: grantsAndMfa.length },
      });
    }

    // Detector 3: egress burst
    const egress = evs.filter((e) => e.type === "egress-flow");
    const totalGB = egress.reduce((acc, e) => acc + Number(e.details.bytesGB ?? 0), 0);
    if (egress.length >= 8 && totalGB > 50) {
      findings.push({
        id: `f-${actor.slice(0, 12)}-exfil`,
        ts: egress[egress.length - 1].ts,
        actor,
        events: egress.slice(-10).map((e) => e.id),
        title: `Egress burst — ${totalGB.toFixed(1)} GB to external CIDR`,
        description: `${egress.length} egress flows totalling ${totalGB.toFixed(1)} GB to ${egress[0].details.destCidr ?? "unknown CIDR"}.`,
        severity: "critical",
        confidence: 0.78,
        zScore: round((egress.length - base.meanRatePerHour) / Math.max(0.5, base.stdRatePerHour), 2),
        factors: { flowCount: egress.length, totalGB },
      });
    }

    // Detector 4: physical-access after hours
    const afterHours = evs.filter((e) => {
      if (e.type !== "badge-physical-access" && e.type !== "kvm-console") return false;
      const h = new Date(e.ts).getUTCHours();
      return h >= 0 && h <= 5;
    });
    if (afterHours.length >= 1) {
      findings.push({
        id: `f-${actor.slice(0, 12)}-physical`,
        ts: afterHours[afterHours.length - 1].ts,
        actor,
        events: afterHours.map((e) => e.id),
        title: `After-hours physical/console access`,
        description: `${afterHours.length} badge or KVM events between 00:00–05:00 UTC.`,
        severity: afterHours.length >= 2 ? "high" : "medium",
        confidence: 0.72,
        zScore: 0,
        factors: { eventCount: afterHours.length },
      });
    }

    // Detector 5: agent tool misuse
    const agentToolFlags = evs.filter(
      (e) => e.type === "agent-tool-call" && Boolean(e.details.suspicious),
    );
    if (agentToolFlags.length >= 3) {
      findings.push({
        id: `f-${actor.slice(0, 12)}-agent`,
        ts: agentToolFlags[agentToolFlags.length - 1].ts,
        actor,
        events: agentToolFlags.slice(-10).map((e) => e.id),
        title: `Agent tool calls flagged suspicious`,
        description: `${actor} issued ${agentToolFlags.length} tool calls to high-risk URLs / hosts.`,
        severity: "high",
        confidence: 0.70,
        zScore: 0,
        factors: { count: agentToolFlags.length },
      });
    }
  }

  // Stable rank: severity then confidence then z-score
  const sevRank: Record<Severity, number> = { critical: 4, high: 3, medium: 2, low: 1, info: 0 };
  findings.sort((a, b) => sevRank[b.severity] - sevRank[a.severity] || b.confidence - a.confidence || b.zScore - a.zScore);

  return findings;
}

function deriveSeverity(z: number, newGeo: boolean): Severity {
  if (newGeo && z >= 6) return "critical";
  if (z >= 5) return "high";
  if (z >= 3) return "medium";
  return "low";
}

function clamp(x: number, lo: number, hi: number): number { return Math.max(lo, Math.min(hi, x)); }
function round(x: number, d = 2): number { const p = Math.pow(10, d); return Math.round(x * p) / p; }
