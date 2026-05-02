import { Suspense } from "react";
import { SettingsShell } from "@/components/settings/SettingsShell";

export default function SettingsPage() {
  return (
    <Suspense fallback={<div style={{ padding: 40, color: "#9AA7B5" }}>Loading…</div>}>
      <SettingsShell />
    </Suspense>
  );
}
