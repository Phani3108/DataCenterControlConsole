"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";

interface NavItem {
  href: string;
  label: string;
  description: string;
}

const NAV: NavItem[] = [
  { href: "/docs/developer", label: "Developer guide", description: "Architecture, data flow, extending" },
  { href: "/docs/api", label: "API reference", description: "Every endpoint, every event" },
];

interface Props {
  title: string;
  eyebrow: string;
  intro: string;
  children: React.ReactNode;
  /** Right-rail TOC items: [{id, label}]. */
  toc?: { id: string; label: string }[];
}

export function DocsLayout({ title, eyebrow, intro, children, toc }: Props) {
  const pathname = usePathname();
  return (
    <Box sx={{ pb: 10 }}>
      {/* Sub-header */}
      <Box sx={{ borderBottom: "1px solid rgba(255,255,255,0.06)", py: 3 }}>
        <Container maxWidth="xl">
          <Stack direction="row" alignItems="flex-start" spacing={3}>
            <Button
              component={Link}
              href="/"
              variant="text"
              color="inherit"
              startIcon={<ArrowBackIcon />}
              sx={{ color: "text.secondary", mt: 0.5 }}
            >
              Control Tower
            </Button>
            <Box sx={{ flex: 1 }}>
              <Chip label={eyebrow} color="primary" size="small" sx={{ mb: 1 }} />
              <Typography variant="h4">{title}</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, maxWidth: 760 }}>
                {intro}
              </Typography>
              <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
                {NAV.map((n) => {
                  const active = pathname === n.href;
                  return (
                    <Button
                      key={n.href}
                      component={Link}
                      href={n.href}
                      size="small"
                      variant={active ? "contained" : "outlined"}
                      color={active ? "primary" : "inherit"}
                      sx={{
                        borderColor: active ? undefined : "rgba(255,255,255,0.18)",
                        textTransform: "none",
                      }}
                    >
                      {n.label}
                    </Button>
                  );
                })}
              </Stack>
            </Box>
          </Stack>
        </Container>
      </Box>

      <Container maxWidth="xl" sx={{ pt: 4 }}>
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "minmax(0, 1fr) 220px" }, gap: 4, alignItems: "start" }}>
          <Box sx={{ minWidth: 0 }}>{children}</Box>
          {toc && toc.length > 0 && (
            <Box sx={{ position: { md: "sticky" }, top: { md: 24 } }}>
              <Typography variant="overline" color="text.secondary">On this page</Typography>
              <Stack spacing={0.5} sx={{ mt: 0.5 }}>
                {toc.map((t) => (
                  <Typography
                    key={t.id}
                    component="a"
                    href={`#${t.id}`}
                    variant="body2"
                    sx={{
                      color: "text.secondary",
                      textDecoration: "none",
                      "&:hover": { color: "primary.light" },
                    }}
                  >
                    {t.label}
                  </Typography>
                ))}
              </Stack>
            </Box>
          )}
        </Box>
      </Container>
    </Box>
  );
}

export function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <Box component="section" id={id} sx={{ scrollMarginTop: 80, mb: 5 }}>
      <Typography
        variant="h5"
        sx={{ fontWeight: 700, letterSpacing: "-0.01em", mb: 1.5, mt: 4, fontSize: "1.5rem" }}
      >
        {title}
      </Typography>
      <Box sx={{ "& > *:first-of-type": { mt: 0 } }}>{children}</Box>
    </Box>
  );
}

export function Para({ children }: { children: React.ReactNode }) {
  return (
    <Typography
      variant="body1"
      color="text.primary"
      sx={{ mb: 2, lineHeight: 1.7, fontSize: "1rem", "& code": codeSx }}
    >
      {children}
    </Typography>
  );
}

export function CodeBlock({ language, children }: { language?: string; children: string }) {
  return (
    <Box
      component="pre"
      sx={{
        m: 0,
        mb: 2,
        p: 2,
        borderRadius: 1,
        bgcolor: "rgba(0,0,0,0.4)",
        border: "1px solid rgba(255,255,255,0.08)",
        overflowX: "auto",
        fontSize: 12,
        fontFamily: "monospace",
        color: "#E8EEF5",
      }}
    >
      {language && (
        <Typography
          component="span"
          sx={{ display: "block", mb: 1, color: "text.secondary", fontFamily: "monospace", fontSize: 10, letterSpacing: "0.1em", textTransform: "uppercase" }}
        >
          {language}
        </Typography>
      )}
      <code>{children}</code>
    </Box>
  );
}

export function Callout({ kind = "info", children }: { kind?: "info" | "warn" | "tip"; children: React.ReactNode }) {
  const colors: Record<string, { bg: string; border: string; tag: string; label: string }> = {
    info: { bg: "rgba(96,165,250,0.06)", border: "rgba(96,165,250,0.4)", tag: "#60A5FA", label: "Note" },
    warn: { bg: "rgba(244,183,64,0.06)", border: "rgba(244,183,64,0.4)", tag: "#F4B740", label: "Caution" },
    tip: { bg: "rgba(74,222,128,0.06)", border: "rgba(74,222,128,0.4)", tag: "#4ADE80", label: "Tip" },
  };
  const c = colors[kind];
  return (
    <Box
      sx={{
        p: 2,
        mb: 2,
        borderRadius: 1,
        border: `1px solid ${c.border}`,
        bgcolor: c.bg,
      }}
    >
      <Typography variant="caption" sx={{ color: c.tag, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", display: "block", mb: 0.5 }}>
        {c.label}
      </Typography>
      <Typography variant="body2" sx={{ "& code": codeSx, lineHeight: 1.6 }}>{children}</Typography>
    </Box>
  );
}

const codeSx = {
  fontFamily: "monospace",
  fontSize: "0.875em",
  bgcolor: "rgba(255,255,255,0.06)",
  px: 0.75,
  py: 0.25,
  borderRadius: 0.5,
  border: "1px solid rgba(255,255,255,0.08)",
};

export { codeSx };
