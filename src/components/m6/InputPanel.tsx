"use client";

import FormControl from "@mui/material/FormControl";
import InputLabel from "@mui/material/InputLabel";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import Stack from "@mui/material/Stack";
import Paper from "@mui/material/Paper";
import FormControlLabel from "@mui/material/FormControlLabel";
import Switch from "@mui/material/Switch";
import type { M6Input } from "@/lib/m6/types";
import type { DAMACFacility, GPUSku } from "@/lib/shared/types";

const GPU_OPTIONS: GPUSku[] = ["H100", "H200", "B200", "GB200-NVL72", "MI300X"];
const STRATEGY_OPTIONS: NonNullable<M6Input["strategy"]>[] = ["compact", "balanced", "spread"];

interface Props {
  value: M6Input;
  onChange: (next: M6Input) => void;
  facilities: DAMACFacility[];
}

export function M6InputPanel({ value, onChange, facilities }: Props) {
  return (
    <Paper elevation={0} sx={{ p: 3, border: "1px solid rgba(255,255,255,0.08)" }}>
      <Typography variant="overline" color="text.secondary">Workload + facility</Typography>
      <Stack spacing={2.5} sx={{ mt: 1.5 }}>
        <TextField
          label="Workload name"
          size="small"
          value={value.workload.name}
          onChange={(e) => onChange({ ...value, workload: { ...value.workload, name: e.target.value } })}
          fullWidth
        />

        <FormControl size="small" fullWidth>
          <InputLabel>Facility</InputLabel>
          <Select
            label="Facility"
            value={value.facilityId}
            onChange={(e) => onChange({ ...value, facilityId: String(e.target.value) })}
          >
            {facilities.map((f) => (
              <MenuItem key={f.id} value={f.id}>
                {f.name} · {f.city} ({f.capacityMW} MW)
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        <FormControl size="small" fullWidth>
          <InputLabel>GPU SKU</InputLabel>
          <Select
            label="GPU SKU"
            value={value.workload.gpu}
            onChange={(e) => onChange({ ...value, workload: { ...value.workload, gpu: e.target.value as GPUSku } })}
          >
            {GPU_OPTIONS.map((g) => (<MenuItem key={g} value={g}>{g}</MenuItem>))}
          </Select>
        </FormControl>

        <TextField
          label="System count"
          type="number"
          size="small"
          value={value.workload.systems}
          onChange={(e) => onChange({ ...value, workload: { ...value.workload, systems: Math.max(1, Number(e.target.value)) } })}
          inputProps={{ min: 1, max: 20000, step: 1 }}
          fullWidth
        />

        <FormControl size="small" fullWidth>
          <InputLabel>Allocation strategy</InputLabel>
          <Select
            label="Allocation strategy"
            value={value.strategy ?? "balanced"}
            onChange={(e) => onChange({ ...value, strategy: e.target.value as M6Input["strategy"] })}
          >
            {STRATEGY_OPTIONS.map((s) => (<MenuItem key={s} value={s}>{s}</MenuItem>))}
          </Select>
        </FormControl>

        <Stack direction="row" spacing={2}>
          <FormControlLabel
            control={
              <Switch
                checked={value.workload.requiresDLC}
                onChange={(e) => onChange({ ...value, workload: { ...value.workload, requiresDLC: e.target.checked } })}
              />
            }
            label={<Typography variant="caption">DLC only</Typography>}
          />
          <FormControlLabel
            control={
              <Switch
                checked={value.workload.n1Critical}
                onChange={(e) => onChange({ ...value, workload: { ...value.workload, n1Critical: e.target.checked } })}
              />
            }
            label={<Typography variant="caption">N+1 critical</Typography>}
          />
        </Stack>
      </Stack>
    </Paper>
  );
}
