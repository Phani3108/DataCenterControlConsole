"use client";

import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Stack from "@mui/material/Stack";
import type { ConstructionEstimate, PricingQuote } from "@/lib/m9/types";

interface Props {
  pricing: PricingQuote[];
  construction: ConstructionEstimate;
}

export function PricingTable({ pricing, construction }: Props) {
  return (
    <Paper elevation={0} sx={{ p: 3, border: "1px solid rgba(255,255,255,0.08)" }}>
      <Typography variant="overline" color="text.secondary">Pricing & timeline</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Per-MW per-month all-in. Construction baseline P50 anchored on Synergy / Linaro / DCD trackers.
      </Typography>

      {pricing.length === 0 && (
        <Typography variant="body2" color="text.secondary">No pricing — facility shortlist is empty.</Typography>
      )}

      {pricing.length > 0 && (
        <Box sx={{ overflowX: "auto" }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell sx={{ color: "text.secondary", fontSize: 11 }}>Facility</TableCell>
                <TableCell sx={{ color: "text.secondary", fontSize: 11 }} align="right">$/MW·month</TableCell>
                <TableCell sx={{ color: "text.secondary", fontSize: 11 }} align="right">Year-1 (60% util)</TableCell>
                <TableCell sx={{ color: "text.secondary", fontSize: 11 }} align="right">5-year contract</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {pricing.map((p) => (
                <TableRow key={p.facilityId}>
                  <TableCell sx={{ fontFamily: "monospace", fontSize: 12 }}>{p.facilityId}</TableCell>
                  <TableCell sx={{ fontSize: 12 }} align="right">${p.pricePerMWMonthUSD.toLocaleString()}</TableCell>
                  <TableCell sx={{ fontSize: 12 }} align="right">${(p.year1USD / 1_000_000).toFixed(2)}M</TableCell>
                  <TableCell sx={{ fontSize: 12 }} align="right">${(p.fiveYearContractUSD / 1_000_000).toFixed(2)}M</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      )}

      {pricing.length > 0 && pricing[0].inclusions.length > 0 && (
        <Box sx={{ pt: 2, mt: 2, borderTop: "1px solid rgba(255,255,255,0.06)" }}>
          <Typography variant="overline" color="text.secondary">Inclusions (all sites)</Typography>
          <Stack direction="row" spacing={1} sx={{ mt: 1, flexWrap: "wrap", gap: 0.75 }}>
            {pricing[0].inclusions.map((inc) => (
              <Box
                key={inc}
                sx={{
                  px: 1.5, py: 0.5, fontSize: 11, borderRadius: 0.5,
                  border: "1px solid rgba(255,255,255,0.1)",
                  color: "text.secondary",
                  bgcolor: "rgba(255,255,255,0.02)",
                }}
              >
                {inc}
              </Box>
            ))}
          </Stack>
        </Box>
      )}

      <Box sx={{ pt: 2, mt: 2, borderTop: "1px solid rgba(255,255,255,0.06)" }}>
        <Typography variant="overline" color="text.secondary">Construction baseline</Typography>
        <Stack direction="row" spacing={3} sx={{ mt: 0.5 }}>
          <Box>
            <Typography variant="caption" color="text.secondary">Permitting (P50/P90)</Typography>
            <Typography variant="body2">{construction.permittingMonthsP50} / {construction.permittingMonthsP90} mo</Typography>
          </Box>
          <Box>
            <Typography variant="caption" color="text.secondary">Construction (P50/P90)</Typography>
            <Typography variant="body2">{construction.constructionMonthsP50} / {construction.constructionMonthsP90} mo</Typography>
          </Box>
          <Box>
            <Typography variant="caption" color="text.secondary">Total (P50)</Typography>
            <Typography variant="body2">{construction.totalMonthsP50} mo</Typography>
          </Box>
        </Stack>
      </Box>
    </Paper>
  );
}
