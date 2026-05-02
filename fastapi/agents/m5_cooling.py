"""
M5 · Cooling & PUE Co-pilot — agent router.

Closed-loop cooling debate. The deterministic engines (TypeScript on the
Next.js side) have already produced a per-zone snapshot, a baseline PUE
breakdown, and a proposed setpoint plan. This module:

  * Loads role personas from roles/m5_cooling.yaml.
  * Runs a 3-agent debate (Telemetry Watcher, Cooling Optimizer, Safety
    Validator) synthesized by the Cooling Narrator (Opus).
  * Streams SSE frames back through the proxy.
  * Caches the response per preset id for byte-identical demo replay.

Request body:
  {
    "input": M5Input,
    "facility": DAMACFacility,
    "zones": ZoneTelemetry[],
    "baselinePUE": PUEBreakdown,
    "proposedPUE": PUEBreakdown,
    "proposals": SetpointProposal[],
    "savings": SavingsForecast,
    "preset_id": "m5-jakarta-2-summer-peak"
  }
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
    (Path(__file__).parent / "roles" / "m5_cooling.yaml").read_text()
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
    zones = body.get("zones", [])
    base = body.get("baselinePUE", {})
    prop = body.get("proposedPUE", {})
    proposals = body.get("proposals", [])
    savings = body.get("savings", {})

    lines = [
        f"Facility: {facility.get('name')} ({facility.get('country')})",
        f"Cooling: {facility.get('coolingType')} · max rack density {facility.get('maxRackDensityKW')} kW",
        f"Ambient: {body.get('input', {}).get('ambientTempC')}°C · IT load {body.get('input', {}).get('itLoadMW')} MW",
        "",
        f"Baseline PUE = {base.get('pue')} (mech {base.get('mechanicalPUE')} · elec {base.get('electricalPUE')})",
        f"Proposed PUE = {prop.get('pue')} (mech {prop.get('mechanicalPUE')} · elec {prop.get('electricalPUE')})",
        f"Daily kWh saved: {savings.get('savedkWhPerDay')} ({savings.get('savedPct')}%)",
        f"Annual $ saved: ${savings.get('annualUSDSaved')} · CO2e avoided: {savings.get('tCO2eAvoidedPerYear')} t/yr",
        "",
        "Per-zone telemetry:",
    ]
    for z in zones:
        lines.append(
            f"  {z['zone']}: {z['rackCount']} racks @ {z['rackDensityKW']} kW · "
            f"inlet {z['inletTempC']}°C / outlet {z['outletTempC']}°C / ΔT {z['deltaTC']}°C · "
            f"fan {z['fanRpmPct']}% · bypass {z['bypassPct']}% · recirc {z['recirculationPct']}% · "
            f"ASHRAE {z['ashraeStatus']}"
        )
    lines.append("")
    lines.append("Optimizer proposals:")
    for p in proposals:
        lines.append(
            f"  {p['zone']}: inlet {p['current']['inletTempC']} → {p['proposed']['inletTempC']}°C, "
            f"fan {p['current']['fanRpmPct']} → {p['proposed']['fanRpmPct']}% · "
            f"projected zone PUE {p['expectedZonePUE']} · A1-OK={p['withinAshraeA1']}"
        )
    return "\n".join(lines)


@router.post("/cooling-debate")
async def cooling_debate(body: dict = Body(...)) -> EventSourceResponse:
    preset_id = body.get("preset_id")
    cached = cache_ref.read(preset_id, body) if preset_id else None
    if cached is not None:
        async def replay():
            for frame in cached.get("frames", []):
                yield {"event": frame.get("event", "message"), "data": json.dumps(frame["data"])}
                await asyncio.sleep(0.01)
        return EventSourceResponse(replay())

    agents = [
        _agent("telemetry_watcher"),
        _agent("cooling_optimizer"),
        _agent("safety_validator"),
    ]
    synth = _agent("cooling_narrator", max_tokens=1200)

    question = (
        f"{_format_packet(body)}\n\n"
        f"Question: should DAMAC accept the optimizer's proposal as-is, modify it per zone, "
        f"or hold the current setpoints? Quote the projected PUE delta and daily kWh impact."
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
