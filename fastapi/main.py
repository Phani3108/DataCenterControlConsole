"""
FastAPI entry point — DC Control Tower agent runtime.

Owns everything that calls Claude: multi-agent debates, structured extraction,
synthesis. The Next.js front-end never sees this URL directly; all traffic
flows through the Next.js /api/agents/[...path] proxy.
"""
from __future__ import annotations

import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from agents import router as agents_router
from agents.runtime import (
    ANTHROPIC_KEY_OVERRIDE,
    OPUS_MODEL_OVERRIDE,
    SONNET_MODEL_OVERRIDE,
)

logging.basicConfig(
    level=os.getenv("LOG_LEVEL", "INFO"),
    format="%(asctime)s %(levelname)s %(name)s | %(message)s",
)
log = logging.getLogger("dc-control-tower")


@asynccontextmanager
async def lifespan(app: FastAPI):
    log.info("DC Control Tower agent runtime starting")
    log.info("  Opus model : %s", os.getenv("ANTHROPIC_OPUS_MODEL", "claude-opus-4-6"))
    log.info("  Sonnet model : %s", os.getenv("ANTHROPIC_SONNET_MODEL", "claude-sonnet-4-6"))
    log.info("  Cache dir : %s", os.getenv("CACHE_DIR", "./src/data/agent-cache"))
    yield
    log.info("DC Control Tower agent runtime shutting down")


app = FastAPI(
    title="DC Control Tower — Agent Runtime",
    description="Multi-agent Claude orchestration for site selection, capacity matching, ops RCA, and compliance.",
    version="0.1.0",
    lifespan=lifespan,
)

# CORS is intentionally tight — only the Next.js proxy should hit this API.
_allowed = os.getenv("NEXT_PUBLIC_APP_URL", "http://localhost:3000")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[_allowed],
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

@app.middleware("http")
async def anthropic_override_middleware(request: Request, call_next):
    """
    Honour FE-stored credential overrides on a per-request basis.

    The Next.js proxy forwards X-Anthropic-Key, X-Anthropic-Opus-Model and
    X-Anthropic-Sonnet-Model headers when the user has saved those values
    in the Settings page. We push them into ContextVars so runtime.client()
    and resolve_model() pick them up without changing the per-router code.

    No headers logged. ContextVars are reset in the finally block so they
    never leak to subsequent requests.
    """
    pairs: list[tuple] = []
    key = request.headers.get("x-anthropic-key")
    if key:
        pairs.append((ANTHROPIC_KEY_OVERRIDE, ANTHROPIC_KEY_OVERRIDE.set(key)))
    opus = request.headers.get("x-anthropic-opus-model")
    if opus:
        pairs.append((OPUS_MODEL_OVERRIDE, OPUS_MODEL_OVERRIDE.set(opus)))
    sonnet = request.headers.get("x-anthropic-sonnet-model")
    if sonnet:
        pairs.append((SONNET_MODEL_OVERRIDE, SONNET_MODEL_OVERRIDE.set(sonnet)))
    try:
        return await call_next(request)
    finally:
        # Reset in reverse order to restore the default contextvar state.
        for var, token in reversed(pairs):
            try:
                var.reset(token)
            except Exception:  # pragma: no cover
                pass


app.include_router(agents_router, prefix="/v1/agents", tags=["agents"])


@app.get("/v1/health")
async def health() -> dict[str, str]:
    return {"status": "ok", "service": "dc-control-tower", "version": "0.1.0"}
