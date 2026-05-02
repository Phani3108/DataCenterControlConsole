"""
M6 · Power & Rack Capacity Allocator — agent router.

Three-analyst debate (Allocation Planner, Grid Engineer, Reliability
Engineer) synthesized by Opus on top of the deterministic bin-packer
output. The pure math (bin-packing, IEEE 1547 phase imbalance, IEEE
3006.7 N-1 redundancy, ASHRAE 90.4 thermal headroom) lives in TypeScript;
this module debates whether the plan ships, needs a rebalance, or needs
a feeder uplift.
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
    (Path(__file__).parent / "roles" / "m6_capacity.yaml").read_text()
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
    facility = body.get("facility", {})
    workload = body.get("input", {}).get("workload", {})
    allocations = body.get("allocations", [])
    phase = body.get("phaseBalance", {})
    redundancy = body.get("redundancy", {})
    thermal = body.get("thermal", {})
    blocking = body.get("blockingFlags", [])

    lines = [
        f"Workload: {workload.get('name')} · {workload.get('systems')} × {workload.get('gpu')} systems "
        f"({'DLC required' if workload.get('requiresDLC') else 'air OK'} · "
        f"{'N+1 critical' if workload.get('n1Critical') else 'standard SLA'}).",
        f"Facility: {facility.get('name')} ({facility.get('coolingType')}, max rack {facility.get('maxRackDensityKW')} kW).",
        f"Requested {body.get('totalRequestedMW')} MW; allocated {body.get('totalAllocatedMW')} MW; "
        f"shortfall {body.get('shortfallMW')} MW.",
        "",
        f"Per-phase: A={phase.get('perPhaseKW', {}).get('A')} kW · "
        f"B={phase.get('perPhaseKW', {}).get('B')} kW · "
        f"C={phase.get('perPhaseKW', {}).get('C')} kW · "
        f"imbalance {phase.get('imbalancePct')}%.",
        f"Phase note: {phase.get('rebalanceSuggestion') or 'within IEEE 1547 6% target.'}",
        "",
        "Feeders & N-1:",
        f"  {redundancy.get('reliabilitySummary')}",
        "",
        f"Thermal: load {thermal.get('totalLoadKW')} kW vs cooling capacity "
        f"{thermal.get('facilityCoolingCapacityKW')} kW; margin {thermal.get('thermalMarginKW')} kW.",
        f"  ASHRAE risk zones: {thermal.get('ashraeRiskZones') or 'none'}.",
        "",
        f"Blocking flags: {blocking or 'none'}.",
        "",
        "Allocation summary:",
    ]
    for a in allocations[:30]:
        lines.append(
            f"  {a['rackId']} ({a['rowZone']}): "
            f"{a['systems']} systems · {a['loadKW']} kW · fit {a['fitPct']}% · "
            f"phase {a['phase']} · {a['busbar']} · {a['feeder']} · {a['cooling']}"
        )
    if len(allocations) > 30:
        lines.append(f"  … and {len(allocations) - 30} more racks")
    return "\n".join(lines)


@router.post("/capacity-debate")
async def capacity_debate(body: dict = Body(...)) -> EventSourceResponse:
    preset_id = body.get("preset_id")
    cached = cache_ref.read(preset_id, body) if preset_id else None
    if cached is not None:
        async def replay():
            for frame in cached.get("frames", []):
                yield {"event": frame.get("event", "message"), "data": json.dumps(frame["data"])}
                await asyncio.sleep(0.01)
        return EventSourceResponse(replay())

    agents = [
        _agent("allocation_planner"),
        _agent("grid_engineer"),
        _agent("reliability_engineer"),
    ]
    synth = _agent("allocation_synthesizer", max_tokens=1200)

    question = (
        f"{_format_packet(body)}\n\n"
        f"Question: should DAMAC commit this allocation as-is, modify it, or refuse it? "
        f"If modified, name the specific moves with kW and feeder identifiers."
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
