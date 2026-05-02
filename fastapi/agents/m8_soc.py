"""
M8 · SOC & Threat-Hunting — agent router.

Multi-agent investigation pipeline (Collector → Analyzer → Triager → SOC Lead).
The deterministic engines (TS) have already produced findings, MITRE
mappings, and per-finding playbooks; the agents debate severity, MITRE
mapping, and the auto / human / suppress triage decision.
"""
from __future__ import annotations

import asyncio
import json
import logging
from pathlib import Path
from typing import Any

import yaml
from fastapi import APIRouter, Body
from sse_starlette.sse import EventSourceResponse

import cache as cache_ref
from .runtime import Agent, debate

log = logging.getLogger(__name__)
router = APIRouter()

_ROLES: dict[str, dict[str, Any]] = yaml.safe_load(
    (Path(__file__).parent / "roles" / "m8_soc.yaml").read_text()
)


def _agent(key: str, max_tokens: int = 900, temperature: float = 0.4) -> Agent:
    cfg = _ROLES[key]
    return Agent(
        role=key,
        model=cfg["model"],
        system_prompt=cfg["system_prompt"],
        max_tokens=max_tokens,
        temperature=temperature,
    )


def _format_packet(body: dict) -> str:
    inp = body.get("input", {})
    facility = body.get("facility", {})
    findings = body.get("findings", [])
    mitre = {m["findingId"]: m for m in body.get("mitre", [])}
    playbooks = {p["findingId"]: p for p in body.get("playbooks", [])}
    triage = body.get("triageBucket", {})
    blocking = body.get("blockingFlags", [])
    events = body.get("events", [])

    lines = [
        f"Facility: {facility.get('name')} ({facility.get('country')}) — window {inp.get('windowHours')}h, scenario {inp.get('scenario')}, sensitivity {inp.get('sensitivity')}",
        f"Events ingested: {len(events)} across {len(body.get('baselines', []))} actors",
        f"Triage bucket — auto:{triage.get('auto')} · human:{triage.get('human')} · suppressed:{triage.get('suppressed')}",
        f"Blocking flags: {blocking or 'none'}",
        "",
        "Findings:",
    ]
    for f in findings[:12]:
        m = mitre.get(f["id"], {})
        p = playbooks.get(f["id"], {})
        lines.append(
            f"  [{f['severity'].upper()}] {f['title']} — z={f.get('zScore')} · conf={f.get('confidence')}\n"
            f"      actor: {f['actor']} · MITRE {m.get('tacticId')} {m.get('tacticName')} → {m.get('techniqueId')} {m.get('techniqueName')}\n"
            f"      countermeasure: {m.get('countermeasureId')} {m.get('countermeasureName')}\n"
            f"      playbook: {len(p.get('steps', []))} steps · dwell-time reduction {p.get('expectedDwellTimeReductionMin')} min\n"
            f"      summary: {f.get('description')}"
        )
    return "\n".join(lines)


@router.post("/soc-debate")
async def soc_debate(body: dict = Body(...)) -> EventSourceResponse:
    preset_id = body.get("preset_id")
    cached = cache_ref.read(preset_id, body) if preset_id else None
    if cached is not None:
        async def replay():
            for frame in cached.get("frames", []):
                yield {"event": frame.get("event", "message"), "data": json.dumps(frame["data"])}
                await asyncio.sleep(0.01)
        return EventSourceResponse(replay())

    agents = [_agent("soc_collector"), _agent("soc_analyzer"), _agent("soc_triager")]
    synth = _agent("soc_lead", max_tokens=1200)

    question = (
        f"{_format_packet(body)}\n\n"
        f"Question: which findings ship as auto-remediation, which page humans, "
        f"and which suppress? Quote MITRE technique IDs and the playbook step counts."
    )

    async def event_gen():
        collected: list[dict] = []
        async for evt in debate(agents=agents, question=question, synthesizer=synth, rounds=1):
            t = evt.get("type")
            if t == "phase":
                data = {"phase": evt.get("phase"), "agent": evt.get("agent")}
                collected.append({"event": "phase", "data": data})
                yield {"event": "phase", "data": json.dumps(data)}
            elif t == "token":
                data = {"agent": evt["agent"], "delta": evt["delta"]}
                collected.append({"event": "token", "data": data})
                yield {"event": "token", "data": json.dumps(data)}
            elif t == "done":
                data = evt.get("result") or evt
                collected.append({"event": "done", "data": data})
                yield {"event": "done", "data": json.dumps(data)}
            elif t == "error":
                yield {"event": "error", "data": json.dumps({"message": evt.get("message", "unknown")})}

        if preset_id and collected:
            cache_ref.write(preset_id, body, {"frames": collected})

    return EventSourceResponse(event_gen())
