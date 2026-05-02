import { describe, it, expect } from "vitest";
import { runSocAnalysis, buildBaselines, classifyAnomalies, mapFindingsToMitre, buildPlaybooks } from "../engines";
import { synthesizeEvents } from "../synth/events";
import type { M8Input } from "../types";

const baseInput: M8Input = {
  facilityId: "uae-dxb-1",
  windowHours: 24,
  scenario: "calm",
  sensitivity: 0.5,
};

describe("M8 · synthesizeEvents", () => {
  it("calm scenario produces a steady stream", () => {
    const events = synthesizeEvents(baseInput);
    expect(events.length).toBeGreaterThan(50);
    expect(events.every((e) => e.facilityId === baseInput.facilityId)).toBe(true);
  });

  it("credential-stuffing injects failed-login burst on ops-engineer-1", () => {
    const events = synthesizeEvents({ ...baseInput, scenario: "credential-stuffing" });
    const failed = events.filter((e) => e.actor === "user:ops-engineer-1" && e.outcome === "failure");
    expect(failed.length).toBeGreaterThanOrEqual(8);
  });

  it("data-exfil-egress injects egress flows", () => {
    const events = synthesizeEvents({ ...baseInput, scenario: "data-exfil-egress" });
    const egress = events.filter((e) => e.type === "egress-flow");
    expect(egress.length).toBeGreaterThanOrEqual(8);
  });
});

describe("M8 · buildBaselines", () => {
  it("hour distribution sums to ~1 per actor", () => {
    const events = synthesizeEvents(baseInput);
    const baselines = buildBaselines(events, baseInput.windowHours);
    for (const b of baselines) {
      const sum = b.hourDist.reduce((a, c) => a + c, 0);
      expect(sum).toBeGreaterThanOrEqual(0.99);
      expect(sum).toBeLessThanOrEqual(1.01);
    }
  });

  it("rate per hour ≈ events / window", () => {
    const events = synthesizeEvents(baseInput);
    const baselines = buildBaselines(events, baseInput.windowHours);
    for (const b of baselines) {
      const actorEvents = events.filter((e) => e.actor === b.actor);
      expect(b.meanRatePerHour).toBeCloseTo(actorEvents.length / baseInput.windowHours, 1);
    }
  });
});

describe("M8 · classifyAnomalies", () => {
  it("calm produces no critical findings", () => {
    const events = synthesizeEvents({ ...baseInput, scenario: "calm" });
    const baselines = buildBaselines(events, baseInput.windowHours);
    const findings = classifyAnomalies(events, baselines, { ...baseInput, scenario: "calm" });
    expect(findings.filter((f) => f.severity === "critical").length).toBe(0);
  });

  it("credential-stuffing produces a credential finding", () => {
    const input = { ...baseInput, scenario: "credential-stuffing" as const };
    const events = synthesizeEvents(input);
    const baselines = buildBaselines(events, input.windowHours);
    const findings = classifyAnomalies(events, baselines, input);
    expect(findings.some((f) => f.id.endsWith("-cred"))).toBe(true);
  });

  it("privilege-escalation produces a priv finding", () => {
    const input = { ...baseInput, scenario: "privilege-escalation" as const };
    const events = synthesizeEvents(input);
    const baselines = buildBaselines(events, input.windowHours);
    const findings = classifyAnomalies(events, baselines, input);
    expect(findings.some((f) => f.id.endsWith("-priv"))).toBe(true);
  });

  it("data-exfil-egress produces an exfil finding (critical severity)", () => {
    const input = { ...baseInput, scenario: "data-exfil-egress" as const };
    const events = synthesizeEvents(input);
    const baselines = buildBaselines(events, input.windowHours);
    const findings = classifyAnomalies(events, baselines, input);
    const exfil = findings.find((f) => f.id.endsWith("-exfil"));
    expect(exfil).toBeDefined();
    expect(exfil!.severity).toBe("critical");
  });

  it("agent-tool-misuse produces an agent finding", () => {
    const input = { ...baseInput, scenario: "agent-tool-misuse" as const };
    const events = synthesizeEvents(input);
    const baselines = buildBaselines(events, input.windowHours);
    const findings = classifyAnomalies(events, baselines, input);
    expect(findings.some((f) => f.id.endsWith("-agent"))).toBe(true);
  });
});

describe("M8 · mapFindingsToMitre", () => {
  it("dispatches finding suffix → MITRE technique", () => {
    const fakeFindings = [
      { id: "f-x-cred", ts: "", actor: "x", events: [], title: "", description: "", severity: "high", confidence: 1, zScore: 0, factors: {} },
      { id: "f-x-priv", ts: "", actor: "x", events: [], title: "", description: "", severity: "high", confidence: 1, zScore: 0, factors: {} },
      { id: "f-x-exfil", ts: "", actor: "x", events: [], title: "", description: "", severity: "critical", confidence: 1, zScore: 0, factors: {} },
      { id: "f-x-physical", ts: "", actor: "x", events: [], title: "", description: "", severity: "medium", confidence: 1, zScore: 0, factors: {} },
      { id: "f-x-agent", ts: "", actor: "x", events: [], title: "", description: "", severity: "high", confidence: 1, zScore: 0, factors: {} },
    ] as Parameters<typeof mapFindingsToMitre>[0];
    const m = mapFindingsToMitre(fakeFindings);
    const byId = Object.fromEntries(m.map((x) => [x.findingId, x]));
    expect(byId["f-x-cred"].techniqueId).toBe("T1110");
    expect(byId["f-x-priv"].techniqueId).toBe("T1098");
    expect(byId["f-x-exfil"].techniqueId).toBe("T1041");
    expect(byId["f-x-physical"].techniqueId).toBe("T1078");
    expect(byId["f-x-agent"].techniqueId).toBe("T1567");
  });
});

describe("M8 · buildPlaybooks", () => {
  it("T1041 (exfil) playbook includes page-oncall (human approval)", () => {
    const findings = [{ id: "f-x-exfil", ts: "", actor: "x", events: ["e1"], title: "", description: "", severity: "critical", confidence: 1, zScore: 0, factors: {} }] as Parameters<typeof buildPlaybooks>[0];
    const mitre = mapFindingsToMitre(findings);
    const playbooks = buildPlaybooks(findings, mitre);
    const steps = playbooks[0].steps;
    expect(steps.some((s) => s.action === "page-oncall" && s.requiresHumanApproval)).toBe(true);
  });

  it("T1110 (cred) playbook starts with verify-identity-mfa", () => {
    const findings = [{ id: "f-x-cred", ts: "", actor: "x", events: ["e1"], title: "", description: "", severity: "high", confidence: 1, zScore: 0, factors: {} }] as Parameters<typeof buildPlaybooks>[0];
    const playbooks = buildPlaybooks(findings, mapFindingsToMitre(findings));
    expect(playbooks[0].steps[0].action).toBe("verify-identity-mfa");
  });

  it("dwell-time reduction is positive", () => {
    const findings = [{ id: "f-x-cred", ts: "", actor: "x", events: [], title: "", description: "", severity: "high", confidence: 1, zScore: 0, factors: {} }] as Parameters<typeof buildPlaybooks>[0];
    const playbooks = buildPlaybooks(findings, mapFindingsToMitre(findings));
    expect(playbooks[0].expectedDwellTimeReductionMin).toBeGreaterThan(0);
  });
});

describe("M8 · runSocAnalysis", () => {
  it("triage bucket sums to total findings", () => {
    const o = runSocAnalysis({ ...baseInput, scenario: "credential-stuffing" });
    const total = o.triageBucket.auto + o.triageBucket.human + o.triageBucket.suppressed;
    expect(total).toBe(o.findings.length);
  });

  it("critical-finding flag appears for exfil scenario", () => {
    const o = runSocAnalysis({ ...baseInput, scenario: "data-exfil-egress" });
    expect(o.blockingFlags).toContain("critical-finding");
  });

  it("human bucket gets all critical + high findings", () => {
    const o = runSocAnalysis({ ...baseInput, scenario: "credential-stuffing" });
    const ch = o.findings.filter((f) => f.severity === "critical" || f.severity === "high").length;
    expect(o.triageBucket.human).toBe(ch);
  });

  it("rejects unknown facility", () => {
    expect(() => runSocAnalysis({ ...baseInput, facilityId: "no-such" })).toThrow(/Unknown facility/);
  });
});
