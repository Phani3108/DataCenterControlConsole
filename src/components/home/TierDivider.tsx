"use client";

import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Typography from "@mui/material/Typography";
import Stack from "@mui/material/Stack";
import { motion } from "framer-motion";

interface Props {
  id: string;
  /** "01", "02", … */
  number: string;
  eyebrow: string;
  title: string;
  /** One-line summary; quantitative if possible. */
  summary: string;
}

/**
 * Tier section header — slides in between module groups on the home page
 * to organise modules by value tier (revenue closer / margin lever / etc).
 */
export function TierDivider({ id, number, eyebrow, title, summary }: Props) {
  return (
    <Box
      id={id}
      component="section"
      sx={{
        py: { xs: 5, md: 7 },
        position: "relative",
      }}
    >
      <Container maxWidth="xl">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.5 }}
          transition={{ duration: 0.6 }}
        >
          <Stack direction={{ xs: "column", md: "row" }} spacing={{ xs: 2, md: 4 }} alignItems="baseline">
            <Stack direction="row" spacing={1.5} alignItems="baseline" sx={{ flexShrink: 0 }}>
              <Typography
                sx={{
                  fontFamily: "monospace",
                  fontSize: { xs: 12, md: 13 },
                  letterSpacing: "0.16em",
                  color: "primary.light",
                }}
              >
                / {number}
              </Typography>
              <Typography
                sx={{
                  fontFamily: "monospace",
                  fontSize: { xs: 11, md: 12 },
                  letterSpacing: "0.18em",
                  color: "text.secondary",
                  textTransform: "uppercase",
                }}
              >
                {eyebrow}
              </Typography>
            </Stack>
            <Box sx={{ flex: 1 }}>
              <Typography
                variant="h3"
                sx={{
                  fontSize: { xs: "1.75rem", md: "2.25rem" },
                  lineHeight: 1.1,
                  letterSpacing: "-0.02em",
                  fontWeight: 700,
                  mb: 1,
                }}
              >
                {title}
              </Typography>
              <Typography
                variant="body1"
                color="text.secondary"
                sx={{ fontSize: { xs: "1rem", md: "1.0625rem" }, lineHeight: 1.55, maxWidth: 760 }}
              >
                {summary}
              </Typography>
            </Box>
          </Stack>
        </motion.div>
      </Container>
      <Box
        aria-hidden
        sx={{
          mt: { xs: 4, md: 5 },
          height: "1px",
          background: "linear-gradient(90deg, transparent 0%, rgba(201,166,107,0.35) 35%, rgba(201,166,107,0.35) 65%, transparent 100%)",
        }}
      />
    </Box>
  );
}
