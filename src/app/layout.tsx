import type { Metadata } from "next";
import { ThemeRegistry } from "@/components/ThemeRegistry";
import { TopNav } from "@/components/shared/TopNav";

export const metadata: Metadata = {
  title: "DC Control Tower · DAMAC Digital",
  description:
    "AI command center for DAMAC Digital — RFP to runtime to capex. Nine multi-agent modules across the AI-capacity P&L.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <ThemeRegistry>
          <TopNav />
          {children}
        </ThemeRegistry>
      </body>
    </html>
  );
}
