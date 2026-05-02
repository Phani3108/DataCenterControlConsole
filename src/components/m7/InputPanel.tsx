"use client";

import FormControl from "@mui/material/FormControl";
import InputLabel from "@mui/material/InputLabel";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import Stack from "@mui/material/Stack";
import Paper from "@mui/material/Paper";
import type { M7Input } from "@/lib/m7/types";
import type { DAMACFacility, GPUSku } from "@/lib/shared/types";

const GPU_OPTIONS: GPUSku[] = ["H100", "H200", "B200", "GB200-NVL72", "MI300X"];
const MIX_OPTIONS: M7Input["workloadMix"][] = ["training-pretraining", "training-finetune", "inference-batch", "mixed"];
const STRESS_OPTIONS: NonNullable<M7Input["stressScenario"]>[] = ["none", "thermal-throttle-row", "nvswitch-degraded", "ecc-spike", "underutilization"];

interface Props {
  value: M7Input;
  onChange: (next: M7Input) => void;
  facilities: DAMACFacility[];
}

export function M7InputPanel({ value, onChange, facilities }: Props) {
  return (
    <Paper elevation={0} sx={{ p: 3, border: "1px solid rgba(255,255,255,0.08)" }}>
      <Typography variant="overline" color="text.secondary">Fleet snapshot inputs</Typography>
      <Stack spacing={2.5} sx={{ mt: 1.5 }}>
        <FormControl size="small" fullWidth>
          <InputLabel>Facility</InputLabel>
          <Select label="Facility" value={value.facilityId} onChange={(e) => onChange({ ...value, facilityId: String(e.target.value) })}>
            {facilities.map((f) => <MenuItem key={f.id} value={f.id}>{f.name}</MenuItem>)}
          </Select>
        </FormControl>

        <FormControl size="small" fullWidth>
          <InputLabel>Fleet GPU</InputLabel>
          <Select label="Fleet GPU" value={value.fleetGpu} onChange={(e) => onChange({ ...value, fleetGpu: e.target.value as GPUSku })}>
            {GPU_OPTIONS.map((g) => <MenuItem key={g} value={g}>{g}</MenuItem>)}
          </Select>
        </FormControl>

        <TextField
          label="Fleet size (# GPUs)"
          type="number" size="small" fullWidth
          value={value.fleetSize}
          onChange={(e) => onChange({ ...value, fleetSize: Math.max(8, Math.min(8000, Number(e.target.value))) })}
          inputProps={{ min: 8, max: 8000, step: 8 }}
        />

        <TextField
          label="Window (hours)"
          type="number" size="small" fullWidth
          value={value.windowHours}
          onChange={(e) => onChange({ ...value, windowHours: Math.max(1, Math.min(168, Number(e.target.value))) })}
          inputProps={{ min: 1, max: 168, step: 1 }}
        />

        <FormControl size="small" fullWidth>
          <InputLabel>Workload mix</InputLabel>
          <Select label="Workload mix" value={value.workloadMix} onChange={(e) => onChange({ ...value, workloadMix: e.target.value as M7Input["workloadMix"] })}>
            {MIX_OPTIONS.map((m) => <MenuItem key={m} value={m}>{m}</MenuItem>)}
          </Select>
        </FormControl>

        <FormControl size="small" fullWidth>
          <InputLabel>Stress scenario</InputLabel>
          <Select label="Stress scenario" value={value.stressScenario ?? "none"} onChange={(e) => onChange({ ...value, stressScenario: e.target.value as M7Input["stressScenario"] })}>
            {STRESS_OPTIONS.map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
          </Select>
        </FormControl>
      </Stack>
    </Paper>
  );
}
