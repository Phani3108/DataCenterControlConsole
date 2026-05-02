"use client";

import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Chip from "@mui/material/Chip";
import Stack from "@mui/material/Stack";

/**
 * Simple SVG-first module illustrations — fast to render, crisp at any zoom,
 * no external asset dependency. Each one is a data-center-themed mini-dashboard
 * that hints at what the module looks like without requiring a full render.
 */

const Frame: React.FC<React.PropsWithChildren<{ title: string; accent?: string }>> = ({
  title,
  accent = "#C9A66B",
  children,
}) => (
  <Box
    sx={{
      position: "relative",
      aspectRatio: "16 / 11",
      width: "100%",
      borderRadius: 2,
      p: 2.5,
      bgcolor: "rgba(255,255,255,0.02)",
      border: "1px solid rgba(255,255,255,0.08)",
      overflow: "hidden",
    }}
  >
    <Stack direction="row" spacing={0.5} sx={{ mb: 2 }}>
      <Box sx={{ width: 8, height: 8, bgcolor: "#EF6A6A", borderRadius: "50%" }} />
      <Box sx={{ width: 8, height: 8, bgcolor: "#F4B740", borderRadius: "50%" }} />
      <Box sx={{ width: 8, height: 8, bgcolor: "#4ADE80", borderRadius: "50%" }} />
      <Typography
        variant="caption"
        sx={{ ml: 2, color: "text.secondary", fontFamily: "monospace", fontSize: 10, letterSpacing: "0.06em" }}
      >
        {title}
      </Typography>
    </Stack>
    <Box sx={{ position: "relative", height: "calc(100% - 32px)" }}>{children}</Box>
    <Box
      aria-hidden
      sx={{
        position: "absolute",
        inset: -20,
        background: `radial-gradient(400px 200px at 80% 20%, ${accent}33, transparent 70%)`,
        pointerEvents: "none",
      }}
    />
  </Box>
);

export function M1Illustration() {
  return (
    <Frame title="/m1-site-intelligence?preset=m1-sea-500mw" accent="#C9A66B">
      <svg viewBox="0 0 400 240" width="100%" height="100%">
        {/* Radar skeleton */}
        <g transform="translate(120,120)" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="1">
          {[20, 40, 60, 80, 100].map((r) => (
            <circle key={r} cx="0" cy="0" r={r} />
          ))}
          {[0, 36, 72, 108, 144, 180, 216, 252, 288, 324].map((deg) => (
            <line
              key={deg}
              x1="0"
              y1="0"
              x2={100 * Math.cos((deg * Math.PI) / 180)}
              y2={100 * Math.sin((deg * Math.PI) / 180)}
            />
          ))}
          {/* Radar polygon */}
          <polygon
            points="82,0 65,47 -20,62 -70,51 -92,-30 -56,-81 15,-95 74,-53 82,0 60,30"
            fill="rgba(201,166,107,0.25)"
            stroke="#C9A66B"
            strokeWidth="1.5"
          />
        </g>
        {/* Ranking bars */}
        <g transform="translate(250,30)">
          {[
            { name: "Johor", w: 170, fill: "#C9A66B" },
            { name: "Jakarta-ext", w: 140, fill: "#4F7CAC" },
            { name: "Bangkok", w: 108, fill: "#2A3340" },
            { name: "Batam", w: 88, fill: "#2A3340" },
          ].map((r, i) => (
            <g key={r.name} transform={`translate(0,${i * 40})`}>
              <text x="0" y="12" fontSize="9" fill="#9AA7B5" fontFamily="monospace">
                {i + 1}. {r.name}
              </text>
              <rect x="0" y="18" width="180" height="6" fill="rgba(255,255,255,0.05)" rx="2" />
              <rect x="0" y="18" width={r.w} height="6" fill={r.fill} rx="2" />
            </g>
          ))}
        </g>
      </svg>
    </Frame>
  );
}

export function M2Illustration() {
  return (
    <Frame title="/m2-capacity-matcher" accent="#4F7CAC">
      <svg viewBox="0 0 400 240" width="100%" height="100%">
        <g transform="translate(20,30)">
          <text x="0" y="0" fontSize="10" fill="#9AA7B5" fontFamily="monospace">
            COST / MWh BREAKDOWN
          </text>
          {[
            { label: "power", w: 140, c: "#C9A66B" },
            { label: "cooling", w: 60, c: "#60A5FA" },
            { label: "gpu amort", w: 120, c: "#F4B740" },
            { label: "real estate", w: 40, c: "#4ADE80" },
            { label: "network", w: 20, c: "#4F7CAC" },
            { label: "staff / ops", w: 50, c: "#EF6A6A" },
          ].map((l, i) => {
            let xAcc = 0;
            for (let k = 0; k < i; k++) {
              xAcc += [140, 60, 120, 40, 20][k] ?? 0;
            }
            return <rect key={l.label} x={xAcc} y="16" height="18" width={l.w} fill={l.c} rx="3" />;
          })}
        </g>
        <g transform="translate(20,90)">
          {[
            { site: "Virginia Loudoun", fit: 92 },
            { site: "Texas Abilene", fit: 84 },
            { site: "Madrid Alcalá", fit: 71 },
          ].map((r, i) => (
            <g key={r.site} transform={`translate(0,${i * 40})`}>
              <text x="0" y="12" fontSize="9" fill="#E8EEF5" fontFamily="monospace">
                {r.site}
              </text>
              <rect x="0" y="18" width="340" height="5" fill="rgba(255,255,255,0.05)" rx="2" />
              <rect x="0" y="18" width={r.fit * 3.4} height="5" fill="#C9A66B" rx="2" />
              <text x="350" y="22" fontSize="9" fill="#C9A66B" fontFamily="monospace" textAnchor="end">
                {r.fit}
              </text>
            </g>
          ))}
        </g>
      </svg>
    </Frame>
  );
}

export function M3Illustration() {
  return (
    <Frame title="INC-2026-0417-01 · Zone B" accent="#EF6A6A">
      <svg viewBox="0 0 400 240" width="100%" height="100%">
        <g transform="translate(20,20)">
          <text x="0" y="0" fontSize="9" fill="#9AA7B5" fontFamily="monospace">
            p99 LATENCY (ms) · 90-min window
          </text>
          <polyline
            points="0,70 30,72 60,68 80,65 100,60 120,58 140,90 160,180 180,145 200,110 220,90 240,78 260,72 280,68 300,64 320,62 340,58 360,56"
            fill="none"
            stroke="#EF6A6A"
            strokeWidth="2"
          />
          <line x1="120" y1="10" x2="120" y2="170" stroke="#EF6A6A" strokeDasharray="3 3" strokeWidth="1" opacity="0.5" />
          <text x="124" y="18" fontSize="9" fill="#EF6A6A" fontFamily="monospace">
            04:17 · anomaly
          </text>
        </g>
        <g transform="translate(20,180)">
          {[
            { l: "Ops", c: "#60A5FA" },
            { l: "Infra", c: "#4F7CAC" },
            { l: "Risk", c: "#F4B740" },
            { l: "RCA synth", c: "#C9A66B" },
          ].map((a, i) => (
            <g key={a.l} transform={`translate(${i * 90},0)`}>
              <circle cx="0" cy="0" r="5" fill={a.c} />
              <text x="10" y="4" fontSize="9" fill="#9AA7B5" fontFamily="monospace">
                {a.l}
              </text>
            </g>
          ))}
        </g>
      </svg>
    </Frame>
  );
}

export function M4Illustration() {
  return (
    <Frame title="KSA fintech · EU customer data" accent="#4ADE80">
      <svg viewBox="0 0 400 240" width="100%" height="100%">
        <g transform="translate(20,20)">
          {[
            { j: "UAE (PDPL)", verdict: "GATED", c: "#F4B740" },
            { j: "Saudi (PDPL+SDAIA)", verdict: "BLOCKED", c: "#EF6A6A" },
            { j: "Spain (EU AI Act)", verdict: "CLEAR", c: "#4ADE80" },
            { j: "Greece (EU AI Act)", verdict: "CLEAR", c: "#4ADE80" },
          ].map((r, i) => (
            <g key={r.j} transform={`translate(0,${i * 40})`}>
              <rect x="0" y="0" width="6" height="26" fill={r.c} rx="2" />
              <text x="14" y="12" fontSize="10" fill="#E8EEF5" fontFamily="monospace">
                {r.j}
              </text>
              <text x="14" y="24" fontSize="9" fill="#9AA7B5" fontFamily="monospace">
                severity: blocking / gating / informational
              </text>
              <rect x="320" y="2" width="44" height="18" fill={`${r.c}22`} stroke={r.c} strokeWidth="1" rx="2" />
              <text x="342" y="14" fontSize="9" fill={r.c} fontFamily="monospace" textAnchor="middle" fontWeight="600">
                {r.verdict}
              </text>
            </g>
          ))}
        </g>
      </svg>
    </Frame>
  );
}

export function M5Illustration() {
  return (
    <Frame title="m5-jakarta-2-summer-peak · cooling loop" accent="#60A5FA">
      <svg viewBox="0 0 400 240" width="100%" height="100%">
        {/* Per-zone heatmap */}
        <g transform="translate(20,20)">
          <text x="0" y="0" fontSize="9" fill="#9AA7B5" fontFamily="monospace">PER-ZONE INLET (°C)</text>
          {[
            { z: "A", t: 22.4, h: "good" },
            { z: "B", t: 23.1, h: "good" },
            { z: "C", t: 25.8, h: "warn" },
            { z: "D", t: 26.4, h: "hot" },
            { z: "E", t: 22.0, h: "good" },
            { z: "F", t: 24.2, h: "good" },
          ].map((r, i) => {
            const colour = r.h === "hot" ? "#EF6A6A" : r.h === "warn" ? "#F4B740" : "#4ADE80";
            return (
              <g key={r.z} transform={`translate(${i * 58},14)`}>
                <rect width="50" height="50" fill={`${colour}33`} stroke={colour} strokeWidth="1.2" rx="4" />
                <text x="25" y="22" fontSize="11" fill="#E8EEF5" fontFamily="monospace" textAnchor="middle">{r.z}</text>
                <text x="25" y="38" fontSize="13" fill={colour} fontFamily="monospace" textAnchor="middle" fontWeight="700">{r.t}</text>
              </g>
            );
          })}
        </g>
        {/* PUE delta callout */}
        <g transform="translate(20,110)">
          <text x="0" y="0" fontSize="9" fill="#9AA7B5" fontFamily="monospace">PUE BASELINE → PROPOSED</text>
          <text x="0" y="32" fontSize="20" fill="#9AA7B5" fontFamily="monospace">1.452</text>
          <text x="80" y="32" fontSize="14" fill="#4ADE80" fontFamily="monospace">→</text>
          <text x="110" y="32" fontSize="22" fill="#4ADE80" fontFamily="monospace" fontWeight="700">1.408</text>
          <text x="0" y="52" fontSize="10" fill="#9AA7B5" fontFamily="monospace">−12% kWh · ≈ $1.4M/yr · 580 t CO₂e</text>
        </g>
        {/* Agent flow */}
        <g transform="translate(20,190)">
          {[
            { l: "Telemetry", c: "#60A5FA" },
            { l: "Optimizer", c: "#4ADE80" },
            { l: "Safety", c: "#EF6A6A" },
            { l: "Narrator", c: "#F4B740" },
          ].map((a, i) => (
            <g key={a.l} transform={`translate(${i * 90},0)`}>
              <circle cx="0" cy="0" r="5" fill={a.c} />
              <text x="10" y="4" fontSize="9" fill="#9AA7B5" fontFamily="monospace">{a.l}</text>
            </g>
          ))}
        </g>
      </svg>
    </Frame>
  );
}

export function M6Illustration() {
  return (
    <Frame title="m6-loudoun-gb200-pod · phase balance" accent="#C9A66B">
      <svg viewBox="0 0 400 240" width="100%" height="100%">
        {/* Rack grid mini-map */}
        <g transform="translate(20,20)">
          <text x="0" y="0" fontSize="9" fill="#9AA7B5" fontFamily="monospace">28 RACKS · GB200 NVL72 · DLC</text>
          {Array.from({ length: 28 }).map((_, i) => {
            const x = (i % 14) * 13;
            const y = 12 + Math.floor(i / 14) * 13;
            const phase = ["#60A5FA", "#C9A66B", "#4ADE80"][i % 3];
            return (
              <g key={i}>
                <rect x={x} y={y} width="10" height="10" fill={phase} stroke={phase} strokeWidth="1" rx="1" opacity="0.85" />
              </g>
            );
          })}
        </g>
        {/* Phase bars */}
        <g transform="translate(20,90)">
          <text x="0" y="0" fontSize="9" fill="#9AA7B5" fontFamily="monospace">3-PHASE LOAD (kW) · IEEE 1547</text>
          {[
            { p: "A", w: 110, c: "#60A5FA" },
            { p: "B", w: 116, c: "#C9A66B" },
            { p: "C", w: 112, c: "#4ADE80" },
          ].map((r, i) => (
            <g key={r.p} transform={`translate(0,${i * 22 + 12})`}>
              <text x="0" y="9" fontSize="10" fill="#E8EEF5" fontFamily="monospace">{r.p}</text>
              <rect x="20" y="0" width="320" height="12" fill="rgba(255,255,255,0.05)" rx="2" />
              <rect x="20" y="0" width={r.w * 2.7} height="12" fill={r.c} rx="2" />
              <text x={20 + r.w * 2.7 + 6} y="9" fontSize="9" fill={r.c} fontFamily="monospace">{r.w * 9} kW</text>
            </g>
          ))}
          <text x="0" y="92" fontSize="10" fill="#4ADE80" fontFamily="monospace">imbalance 2.7% · within 6% target</text>
        </g>
        {/* N-1 label */}
        <g transform="translate(20,210)">
          <rect x="0" y="-12" width="80" height="18" fill="rgba(74,222,128,0.16)" rx="3" />
          <text x="40" y="0" fontSize="10" fill="#4ADE80" fontFamily="monospace" textAnchor="middle" fontWeight="700">N-1 OK</text>
          <text x="92" y="0" fontSize="10" fill="#9AA7B5" fontFamily="monospace">600 kW margin</text>
        </g>
      </svg>
    </Frame>
  );
}

export function M7Illustration() {
  return (
    <Frame title="m7-tx-b200-throttle · OODA loop" accent="#4ADE80">
      <svg viewBox="0 0 400 240" width="100%" height="100%">
        {/* Fleet heatmap */}
        <g transform="translate(20,20)">
          <text x="0" y="0" fontSize="9" fill="#9AA7B5" fontFamily="monospace">768 GPUs · status</text>
          {Array.from({ length: 96 }).map((_, i) => {
            const isThrottled = (i % 24) > 17 && (i % 24) < 24;
            const isUnder = i % 23 === 0;
            const fill = isThrottled ? "#F4B740" : isUnder ? "#60A5FA" : "#4ADE80";
            const x = (i % 16) * 11;
            const y = 12 + Math.floor(i / 16) * 11;
            return <rect key={i} x={x} y={y} width="9" height="9" fill={fill} opacity="0.8" rx="1" />;
          })}
        </g>
        <g transform="translate(220,20)">
          <text x="0" y="0" fontSize="9" fill="#9AA7B5" fontFamily="monospace">UTILIZATION · SM%</text>
          {Array.from({ length: 10 }).map((_, i) => {
            const h = [12, 18, 22, 26, 28, 50, 80, 90, 70, 30][i];
            return <rect key={i} x={i * 16} y={50 - h / 2} width="12" height={h} fill="#C9A66B" rx="1" />;
          })}
          <text x="0" y="80" fontSize="9" fill="#9AA7B5" fontFamily="monospace">mean 71% · σ 18 · target 80</text>
        </g>
        <g transform="translate(20,140)">
          <text x="0" y="0" fontSize="9" fill="#9AA7B5" fontFamily="monospace">RECOMMENDED ACTIONS</text>
          {[
            { k: "Migrate hot rack R007 → R012", c: "#EF6A6A", g: "+6%" },
            { k: "Queue 64 idle GPUs (MIG split)", c: "#60A5FA", g: "+8%" },
            { k: "Drain 1 GPU (uncorrected ECC)", c: "#B91C1C", g: "+4%" },
          ].map((r, i) => (
            <g key={i} transform={`translate(0,${14 + i * 22})`}>
              <rect x="0" y="-10" width="3" height="14" fill={r.c} rx="1" />
              <text x="10" y="0" fontSize="10" fill="#E8EEF5" fontFamily="monospace">{r.k}</text>
              <text x="335" y="0" fontSize="10" fill="#4ADE80" fontFamily="monospace" textAnchor="end">{r.g}</text>
            </g>
          ))}
        </g>
      </svg>
    </Frame>
  );
}

export function M8Illustration() {
  return (
    <Frame title="m8-uae-credstuff · INC-2026-cred-014" accent="#EF6A6A">
      <svg viewBox="0 0 400 240" width="100%" height="100%">
        <g transform="translate(20,20)">
          <text x="0" y="0" fontSize="9" fill="#9AA7B5" fontFamily="monospace">FINDINGS · SEVERITY</text>
          {[
            { sev: "CRITICAL", t: "T1110 + T1078 burst", a: "user:ops-engineer-1", c: "#B91C1C" },
            { sev: "HIGH", t: "T1098 priv escalation", a: "user:tenant-admin-1", c: "#EF6A6A" },
            { sev: "MED", t: "T1041 egress flow", a: "service:terraform-cd", c: "#F4B740" },
          ].map((r, i) => (
            <g key={i} transform={`translate(0,${14 + i * 38})`}>
              <rect x="0" y="0" width="56" height="18" fill={`${r.c}22`} stroke={r.c} strokeWidth="1" rx="2" />
              <text x="28" y="12" fontSize="9" fill={r.c} fontFamily="monospace" textAnchor="middle" fontWeight="700">{r.sev}</text>
              <text x="64" y="9" fontSize="10" fill="#E8EEF5" fontFamily="monospace">{r.t}</text>
              <text x="64" y="22" fontSize="9" fill="#9AA7B5" fontFamily="monospace">{r.a}</text>
            </g>
          ))}
        </g>
        <g transform="translate(20,150)">
          <text x="0" y="0" fontSize="9" fill="#9AA7B5" fontFamily="monospace">PLAYBOOK · MFA + ROTATE + BLOCK CIDR</text>
          {["MFA", "Rotate", "Snapshot", "Block CIDR (human)"].map((s, i) => (
            <g key={s} transform={`translate(${i * 90},14)`}>
              <circle cx="0" cy="14" r="9" fill="rgba(74,222,128,0.16)" stroke="#4ADE80" strokeWidth="1" />
              <text x="0" y="18" fontSize="9" fill="#4ADE80" textAnchor="middle" fontWeight="700">{i + 1}</text>
              <text x="0" y="34" fontSize="9" fill="#E8EEF5" fontFamily="monospace" textAnchor="middle">{s}</text>
            </g>
          ))}
        </g>
        <g transform="translate(20,220)">
          <text x="0" y="0" fontSize="10" fill="#4ADE80" fontFamily="monospace">−22 min dwell time · auto + 1 human approval</text>
        </g>
      </svg>
    </Frame>
  );
}

export function M9Illustration() {
  return (
    <Frame title="m9-riyadh-2mw-q3 · tenant copilot" accent="#F4B740">
      <svg viewBox="0 0 400 240" width="100%" height="100%">
        <g transform="translate(20,20)">
          <rect x="0" y="0" width="360" height="42" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.1)" rx="4" />
          <text x="12" y="16" fontSize="10" fill="#9AA7B5" fontFamily="monospace">CUSTOMER QUESTION</text>
          <text x="12" y="32" fontSize="11" fill="#E8EEF5" fontFamily="monospace">"Can I add 2 MW in Riyadh by Q3 2026?"</text>
        </g>
        <g transform="translate(20,80)">
          <text x="0" y="0" fontSize="9" fill="#9AA7B5" fontFamily="monospace">FACILITY FIT</text>
          {[
            { name: "Riyadh-1", fit: 86, label: "RECOMMENDED", c: "#4ADE80" },
            { name: "Dammam-1", fit: 64, label: "FITS", c: "#60A5FA" },
            { name: "Madrid-1", fit: 28, label: "BLOCKED", c: "#EF6A6A" },
          ].map((r, i) => (
            <g key={r.name} transform={`translate(0,${12 + i * 28})`}>
              <text x="0" y="9" fontSize="9" fill="#E8EEF5" fontFamily="monospace">{r.name}</text>
              <rect x="80" y="2" width="180" height="8" fill="rgba(255,255,255,0.05)" rx="2" />
              <rect x="80" y="2" width={r.fit * 1.8} height="8" fill={r.c} rx="2" />
              <rect x="266" y="-4" width="78" height="16" fill={`${r.c}22`} stroke={r.c} strokeWidth="0.8" rx="2" />
              <text x="305" y="7" fontSize="8" fill={r.c} fontFamily="monospace" textAnchor="middle" fontWeight="700">{r.label}</text>
            </g>
          ))}
        </g>
        <g transform="translate(20,180)">
          <text x="0" y="0" fontSize="9" fill="#9AA7B5" fontFamily="monospace">PRICING · 5-YEAR</text>
          <text x="0" y="22" fontSize="20" fill="#F4B740" fontFamily="monospace" fontWeight="700">$24M</text>
          <text x="100" y="22" fontSize="11" fill="#9AA7B5" fontFamily="monospace">5-yr contract · ~22 mo to ready</text>
        </g>
      </svg>
    </Frame>
  );
}
