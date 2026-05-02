import type { M8Input, SOCEvent, SOCEventType } from "../types";

/**
 * Synthetic SOC event stream generator.
 *
 * Generates a realistic mix of IAM logins, control-plane API calls, badge
 * swipes, SSH jumps, KVM sessions, egress flows, config changes, and
 * agent tool calls over the requested window. The `scenario` knob injects
 * a known attack pattern so the analyzer + agents have something to find.
 */

interface ActorProfile {
  actor: string;
  geos: string[];
  baseRate: number;            // events per hour
  workHourBias: boolean;
  resources: string[];
  type: SOCEventType[];
}

const ACTORS: ActorProfile[] = [
  { actor: "user:ops-engineer-1", geos: ["AE"], baseRate: 16, workHourBias: true, resources: ["dc-mgmt-portal", "console:rack-A1"], type: ["iam-login", "ssh-jumpbox", "kvm-console", "config-change"] },
  { actor: "user:ops-engineer-2", geos: ["AE"], baseRate: 14, workHourBias: true, resources: ["dc-mgmt-portal", "console:rack-B2"], type: ["iam-login", "ssh-jumpbox", "kvm-console"] },
  { actor: "user:facility-tech-1", geos: ["AE"], baseRate: 8, workHourBias: true, resources: ["badge:zone-A", "badge:zone-B"], type: ["badge-physical-access"] },
  { actor: "user:tenant-admin-1", geos: ["US"], baseRate: 22, workHourBias: false, resources: ["api:tenant-v1"], type: ["iam-login", "api-control-plane", "iam-key-rotate"] },
  { actor: "service:terraform-cd", geos: ["US"], baseRate: 40, workHourBias: false, resources: ["api:tenant-v1", "api:network-v1"], type: ["api-control-plane", "config-change"] },
  { actor: "agent:tenant-copilot", geos: ["US", "AE"], baseRate: 18, workHourBias: false, resources: ["api:tenant-v1", "api:capacity-v1"], type: ["agent-tool-call", "api-control-plane"] },
  { actor: "agent:soc-bot", geos: ["AE"], baseRate: 6, workHourBias: false, resources: ["log:siem", "api:guardrail-v1"], type: ["agent-tool-call"] },
];

function seedFn(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 100000) / 100000; };
}

export function synthesizeEvents(input: M8Input): SOCEvent[] {
  const rng = seedFn(`${input.facilityId}::${input.windowHours}::${input.scenario}::${input.sensitivity}`);
  const events: SOCEvent[] = [];
  const now = Date.now();
  const startMs = now - input.windowHours * 3600 * 1000;

  let counter = 0;
  for (const a of ACTORS) {
    const totalEvents = Math.round(a.baseRate * input.windowHours * (0.85 + rng() * 0.3));
    for (let i = 0; i < totalEvents; i++) {
      const hourBias = a.workHourBias ? hourBiasedTimestamp(startMs, input.windowHours, rng) : startMs + rng() * input.windowHours * 3600 * 1000;
      const ts = new Date(hourBias).toISOString();
      const type = a.type[Math.floor(rng() * a.type.length)];
      const resource = a.resources[Math.floor(rng() * a.resources.length)];
      const geo = a.geos[Math.floor(rng() * a.geos.length)];
      const outcome: SOCEvent["outcome"] = rng() < 0.96 ? "success" : rng() < 0.5 ? "denied" : "failure";
      events.push({
        id: `evt-${(++counter).toString(36)}`,
        ts,
        facilityId: input.facilityId,
        type,
        actor: a.actor,
        source: `${geo}::${(rng() * 254 | 0)}.${(rng() * 254 | 0)}.${(rng() * 254 | 0)}.${(rng() * 254 | 0)}`,
        resource,
        outcome,
        details: { geo, sessionId: `s${counter.toString(36)}` },
      });
    }
  }

  // Inject scenario.
  const inject = (extras: Partial<SOCEvent>[]) => {
    for (const e of extras) {
      events.push({
        id: `evt-inj-${(++counter).toString(36)}`,
        ts: new Date(now - rng() * 3600 * 1000).toISOString(),
        facilityId: input.facilityId,
        type: "iam-login",
        actor: "user:ops-engineer-1",
        source: "??::1.2.3.4",
        resource: "dc-mgmt-portal",
        outcome: "failure",
        details: {},
        ...e,
      } as SOCEvent);
    }
  };

  switch (input.scenario) {
    case "credential-stuffing": {
      const target = "user:ops-engineer-1";
      const burst = 14 + Math.floor(rng() * 8);
      const arr: Partial<SOCEvent>[] = [];
      for (let i = 0; i < burst; i++) {
        arr.push({
          actor: target, type: "iam-login",
          source: `??::185.${(rng() * 254 | 0)}.${(rng() * 254 | 0)}.${(rng() * 254 | 0)}`,
          outcome: "failure", details: { geo: "RU", anonProxy: true },
        });
      }
      arr.push({ actor: target, type: "iam-login", outcome: "success", details: { geo: "RU", anonProxy: true } });
      inject(arr);
      break;
    }
    case "privilege-escalation":
      inject([
        { actor: "user:tenant-admin-1", type: "iam-key-rotate", resource: "iam:role-admin", outcome: "success", details: { newPolicy: "AdministratorAccess" } },
        { actor: "user:tenant-admin-1", type: "config-change", resource: "iam:policy-binding", outcome: "success", details: { added: "*" } },
        { actor: "user:tenant-admin-1", type: "api-control-plane", resource: "api:guardrail-v1", outcome: "success", details: { call: "DisableMFAOnUser" } },
      ]);
      break;
    case "data-exfil-egress": {
      const arr: Partial<SOCEvent>[] = [];
      for (let i = 0; i < 12; i++) {
        arr.push({
          actor: "service:terraform-cd",
          type: "egress-flow",
          resource: "egress:object-store",
          outcome: "success",
          source: `AE::10.40.${(rng() * 254 | 0)}.${(rng() * 254 | 0)}`,
          details: { destCidr: "92.43.0.0/16", bytesGB: 8.2 + rng() * 4 },
        });
      }
      inject(arr);
      break;
    }
    case "physical-after-hours":
      inject([
        { actor: "user:facility-tech-1", type: "badge-physical-access", resource: "badge:cage-aiwest", outcome: "success", details: { hour: 3 } },
        { actor: "user:facility-tech-1", type: "kvm-console", resource: "console:rack-AiWest-12", outcome: "success", details: { hour: 3 } },
      ]);
      break;
    case "agent-tool-misuse": {
      const arr: Partial<SOCEvent>[] = [];
      for (let i = 0; i < 8; i++) {
        arr.push({
          actor: "agent:tenant-copilot",
          type: "agent-tool-call",
          resource: "tool:fetch_url",
          outcome: "success",
          source: "AE::10.10.5.5",
          details: { url: "https://pastebin.com/?id=" + Math.floor(rng() * 1000), suspicious: true },
        });
      }
      inject(arr);
      break;
    }
    case "calm":
    default:
      break;
  }

  events.sort((a, b) => a.ts.localeCompare(b.ts));
  return events;
}

function hourBiasedTimestamp(startMs: number, windowHours: number, rng: () => number): number {
  // Bias toward 8am-6pm local; 70% inside, 30% outside.
  const bias = rng() < 0.7;
  if (bias) {
    const hourPick = 8 + Math.floor(rng() * 10);
    const dayOffset = Math.floor(rng() * Math.ceil(windowHours / 24));
    return startMs + dayOffset * 24 * 3600 * 1000 + hourPick * 3600 * 1000 + rng() * 3600 * 1000;
  }
  return startMs + rng() * windowHours * 3600 * 1000;
}
