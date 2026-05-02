"""
M7 · GPU Fleet Observability — agent router.

OODA loop debate (Fleet Observer → Orienter → Decider) synthesized by Opus
on top of the deterministic fleet stats + recommender output produced by
the TypeScript engines.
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
    (Path(__file__).parent / "roles" / "m7_fleet.yaml").read_text()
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
    util = body.get("utilization", {})
    throttle = body.get("throttle", {})
    errors = body.get("errors", {})
    recs = body.get("recommendations", [])
    blocking = body.get("blockingFlags", [])

    lines = [
        f"Facility: {inp.get('facilityId')} · GPU SKU {inp.get('fleetGpu')} · {inp.get('fleetSize')} GPUs · "
        f"workload {inp.get('workloadMix')} · stress {inp.get('stressScenario')} · window {inp.get('windowHours')}h.",
        "",
        "Utilization:",
        f"  SM mean {util.get('meanSmUtil')}% · median {util.get('medianSmUtil')}% · "
        f"p10 {util.get('p10SmUtil')}% / p90 {util.get('p90SmUtil')}% · σ {util.get('smStdDev')}",
        f"  Mem mean {util.get('meanMemUtil')}%",
        f"  Underutilized {util.get('underutilizedGpus')} · Hot {util.get('hotGpus')} · Throttled {util.get('throttledGpus')}",
        "",
        "Throttle:",
        f"  Total events {throttle.get('totalEvents')} across {throttle.get('affectedGpus')} GPUs",
        f"  Hotspot racks: {throttle.get('hotspotRacks') or 'none'}",
        f"  Worst node: {throttle.get('worstNodeId')}",
        "",
        "Errors:",
        f"  NVLink errors: {errors.get('nvlinkErrorsTotal')} (affecting {errors.get('nvlinkAffectedGpus')} GPUs)",
        f"  ECC corrected: {errors.get('eccCorrectedTotal')} · uncorrected: {errors.get('eccUncorrectedTotal')}",
        f"  Drain candidates: {len(errors.get('drainCandidates', []))} GPUs",
        f"  Estimated lost throughput: {errors.get('lostThroughputHours')} GPU-hr",
        "",
        f"Blocking flags: {blocking or 'none'}",
        f"Expected aggregate throughput gain: {body.get('expectedThroughputGainPct')}%",
        "",
        "Engine recommendations:",
    ]
    for r in recs[:12]:
        scope = (
            f"rack {r.get('rack')}" if r.get("rack")
            else f"{len(r.get('gpuIds', []))} GPUs"
        )
        lines.append(
            f"  · [{r['priority']}] {r['kind']} on {scope} · gain ~{r['expectedGainPct']}% — {r['reason']}"
        )
    return "\n".join(lines)


@router.post("/fleet-debate")
async def fleet_debate(body: dict = Body(...)) -> EventSourceResponse:
    preset_id = body.get("preset_id")
    cached = cache_ref.read(preset_id, body) if preset_id else None
    if cached is not None:
        async def replay():
            for frame in cached.get("frames", []):
                yield {"event": frame.get("event", "message"), "data": json.dumps(frame["data"])}
                await asyncio.sleep(0.01)
        return EventSourceResponse(replay())

    agents = [_agent("fleet_observer"), _agent("fleet_orienter"), _agent("fleet_decider")]
    synth = _agent("action_synthesizer", max_tokens=1200)

    question = (
        f"{_format_packet(body)}\n\n"
        f"Question: which 3 actions does DAMAC commit first to recover throughput? "
        f"For each action, name the rack or GPU set, the expected gain, and the rule basis."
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
