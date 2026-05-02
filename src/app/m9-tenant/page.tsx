import { Suspense } from "react";
import { M9SimulatorShell } from "@/components/m9/SimulatorShell";

export default function M9Page() {
  return (
    <Suspense fallback={<div style={{ padding: 40, color: "#9AA7B5" }}>Loading scenario…</div>}>
      <M9SimulatorShell />
    </Suspense>
  );
}
