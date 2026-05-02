"use client";

import FormControl from "@mui/material/FormControl";
import InputLabel from "@mui/material/InputLabel";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import Stack from "@mui/material/Stack";
import Slider from "@mui/material/Slider";
import Paper from "@mui/material/Paper";
import type { M8Input } from "@/lib/m8/types";
import type { DAMACFacility } from "@/lib/shared/types";

const SCENARIOS: M8Input["scenario"][] = ["calm", "credential-stuffing", "privilege-escalation", "data-exfil-egress", "physical-after-hours", "agent-tool-misuse"];

interface Props {
  value: M8Input;
  onChange: (next: M8Input) => void;
  facilities: DAMACFacility[];
}

export function M8InputPanel({ value, onChange, facilities }: Props) {
  return (
    <Paper elevation={0} sx={{ p: 3, border: "1px solid rgba(255,255,255,0.08)" }}>
      <Typography variant="overline" color="text.secondary">SOC scenario</Typography>
      <Stack spacing={2.5} sx={{ mt: 1.5 }}>
        <FormControl size="small" fullWidth>
          <InputLabel>Facility</InputLabel>
          <Select label="Facility" value={value.facilityId} onChange={(e) => onChange({ ...value, facilityId: String(e.target.value) })}>
            {facilities.map((f) => <MenuItem key={f.id} value={f.id}>{f.name}</MenuItem>)}
          </Select>
        </FormControl>

        <TextField
          label="Window (hours)"
          type="number" size="small" fullWidth
          value={value.windowHours}
          onChange={(e) => onChange({ ...value, windowHours: Math.max(1, Math.min(168, Number(e.target.value))) })}
          inputProps={{ min: 1, max: 168, step: 1 }}
        />

        <FormControl size="small" fullWidth>
          <InputLabel>Stress scenario</InputLabel>
          <Select label="Stress scenario" value={value.scenario} onChange={(e) => onChange({ ...value, scenario: e.target.value as M8Input["scenario"] })}>
            {SCENARIOS.map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
          </Select>
        </FormControl>

        <div>
          <Typography variant="caption" color="text.secondary">
            Sensitivity — {(value.sensitivity * 100).toFixed(0)}%
          </Typography>
          <Slider
            value={value.sensitivity}
            min={0}
            max={1}
            step={0.05}
            onChange={(_, v) => onChange({ ...value, sensitivity: Number(v) })}
            sx={{ mt: 1 }}
          />
        </div>
      </Stack>
    </Paper>
  );
}
