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
import type { M5Input } from "@/lib/m5/types";
import type { DAMACFacility } from "@/lib/shared/types";

interface Props {
  value: M5Input;
  onChange: (next: M5Input) => void;
  facilities: DAMACFacility[];
}

export function M5InputPanel({ value, onChange, facilities }: Props) {
  return (
    <Paper elevation={0} sx={{ p: 3, border: "1px solid rgba(255,255,255,0.08)" }}>
      <Typography variant="overline" color="text.secondary">Scenario inputs</Typography>
      <Stack spacing={2.5} sx={{ mt: 1.5 }}>
        <FormControl size="small" fullWidth>
          <InputLabel>Facility</InputLabel>
          <Select
            label="Facility"
            value={value.facilityId}
            onChange={(e) => onChange({ ...value, facilityId: String(e.target.value) })}
          >
            {facilities.map((f) => (
              <MenuItem key={f.id} value={f.id}>
                {f.name} · {f.city}, {f.country}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        <TextField
          label="Hour of day (0–23)"
          type="number"
          size="small"
          value={value.hourOfDay}
          onChange={(e) => onChange({ ...value, hourOfDay: clamp(Number(e.target.value), 0, 23) })}
          inputProps={{ min: 0, max: 23, step: 1 }}
          fullWidth
        />

        <TextField
          label="Ambient outside temp (°C)"
          type="number"
          size="small"
          value={value.ambientTempC}
          onChange={(e) => onChange({ ...value, ambientTempC: Number(e.target.value) })}
          inputProps={{ min: -10, max: 55, step: 0.5 }}
          fullWidth
        />

        <TextField
          label="IT load (MW)"
          type="number"
          size="small"
          value={value.itLoadMW}
          onChange={(e) => onChange({ ...value, itLoadMW: Number(e.target.value) })}
          inputProps={{ min: 0.5, max: 200, step: 0.5 }}
          fullWidth
        />

        <div>
          <Typography variant="caption" color="text.secondary">
            AI training rack share — {(value.aiTrainingShare * 100).toFixed(0)}%
          </Typography>
          <Slider
            value={value.aiTrainingShare}
            min={0}
            max={1}
            step={0.05}
            onChange={(_, v) => onChange({ ...value, aiTrainingShare: Number(v) })}
            sx={{ mt: 1 }}
          />
        </div>

        <div>
          <Typography variant="caption" color="text.secondary">
            Optimizer aggressiveness — {(((value.aggressiveness ?? 0.55)) * 100).toFixed(0)}%
          </Typography>
          <Slider
            value={value.aggressiveness ?? 0.55}
            min={0}
            max={1}
            step={0.05}
            onChange={(_, v) => onChange({ ...value, aggressiveness: Number(v) })}
            sx={{ mt: 1 }}
          />
        </div>
      </Stack>
    </Paper>
  );
}

function clamp(x: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, x));
}
