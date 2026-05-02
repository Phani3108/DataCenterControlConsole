"""
M9 · Tenant Capacity Copilot — agent router.

Two endpoints:
  * /capacity-debate — multi-agent debate over the deterministic capacity
    answer (Intent → Capacity → Commercial → Tenant Liaison Opus).
  * /capacity-chat   — single-turn Opus follow-up grounded on the same
    capacity-answer payload (for ad-hoc tenant questions).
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
from .runtime import Agent, debate, client, resolve_model

log = logging.getLogger(__name__)
router = APIRouter()

_ROLES: dict[str, dict[str, Any]] = yaml.safe_load(
    (Path(__file__).parent / "roles" / "m9_tenant.yaml").read_text()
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
    answer = body.get("answer", {})
    intent = answer.get("intent", {})
    fits = answer.get("facilityFits", [])
    pricing = answer.get("pricing", [])
    construction = answer.get("construction", {})
    blocking = answer.get("blockingFlags", [])

    lines = [
        f"Customer question: \"{answer.get('question')}\"",
        f"Intent: {intent.get('rationale')} (conf {intent.get('confidence')})",
        f"  inferredMW={intent.get('inferredTargetMW')} · region={intent.get('inferredRegion')} · "
        f"countries={intent.get('inferredCountries')} · deadline={intent.get('inferredDeadline')}",
        "",
        "Facility fits (top 6):",
    ]
    for f in fits[:6]:
        site = f["facility"]
        lines.append(
            f"  · {site['name']} ({site['city']}, {site['country']}) — "
            f"fit {f['fitScore']} · "
            f"{f['availableMW']} MW available · ready in {f['monthsToReady']} mo · "
            f"meets={f['meetsConstraints']} · blocking={f['blockingReasons'] or 'none'}"
        )
    lines.append("")
    lines.append(
        f"Construction baseline: P50 {construction.get('totalMonthsP50')} mo "
        f"(perm {construction.get('permittingMonthsP50')} · build {construction.get('constructionMonthsP50')})"
    )
    lines.append("")
    if pricing:
        lines.append("Pricing references:")
        for p in pricing:
            lines.append(
                f"  · {p['facilityId']}: ${p['pricePerMWMonthUSD']}/MW·month · "
                f"5-yr ${p['fiveYearContractUSD']}"
            )
    lines.append(f"Blocking flags: {blocking or 'none'}")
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

    agents = [_agent("intent_extractor"), _agent("capacity_reasoner"), _agent("commercial_drafter")]
    synth = _agent("tenant_liaison", max_tokens=1300)

    question = (
        f"{_format_packet(body)}\n\n"
        f"Question: write the customer-facing answer. Address yes/no/conditional, "
        f"recommended facility (or shortlist), timeline, and headline pricing."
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


@router.post("/capacity-chat")
async def capacity_chat(body: dict = Body(...)) -> EventSourceResponse:
    question = body.get("question", "")
    context = _format_packet({"answer": body.get("answer", {})})
    agent = _agent("tenant_liaison", max_tokens=900, temperature=0.3)
    model = resolve_model(agent.model)
    prompt = (
        f"Capacity answer context:\n{context}\n\n"
        f"Customer follow-up: {question}"
    )

    async def event_gen():
        yield {"event": "phase", "data": json.dumps({"phase": "answering", "agent": agent.role})}
        async with client().messages.stream(
            model=model,
            max_tokens=agent.max_tokens,
            temperature=agent.temperature,
            system=agent.system_prompt,
            messages=[{"role": "user", "content": prompt}],
        ) as stream:
            async for text in stream.text_stream:
                yield {"event": "token", "data": json.dumps({"agent": agent.role, "delta": text})}
        yield {"event": "done", "data": json.dumps({"ok": True})}

    return EventSourceResponse(event_gen())
