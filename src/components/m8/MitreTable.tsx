"use client";

import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import type { AnomalyFinding, MitreMapping } from "@/lib/m8/types";

interface Props {
  mitre: MitreMapping[];
  findings: AnomalyFinding[];
}

export function MitreTable({ mitre, findings }: Props) {
  const findingsById = Object.fromEntries(findings.map((f) => [f.id, f]));
  return (
    <Paper elevation={0} sx={{ p: 3, border: "1px solid rgba(255,255,255,0.08)" }}>
      <Typography variant="overline" color="text.secondary">MITRE ATT&amp;CK + D3FEND</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Per-finding tactic / technique / countermeasure. Cite ids back the rule basis.
      </Typography>
      {mitre.length === 0 && (
        <Typography variant="body2" color="text.secondary">No mappings — no findings to map.</Typography>
      )}
      {mitre.length > 0 && (
        <Box sx={{ overflowX: "auto" }}>
          <Table size="small" sx={{ minWidth: 700 }}>
            <TableHead>
              <TableRow>
                <TableCell sx={{ color: "text.secondary", fontSize: 11 }}>Finding</TableCell>
                <TableCell sx={{ color: "text.secondary", fontSize: 11 }}>Tactic</TableCell>
                <TableCell sx={{ color: "text.secondary", fontSize: 11 }}>Technique</TableCell>
                <TableCell sx={{ color: "text.secondary", fontSize: 11 }}>Countermeasure</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {mitre.map((m) => {
                const f = findingsById[m.findingId];
                return (
                  <TableRow key={m.findingId}>
                    <TableCell sx={{ fontSize: 12 }}>
                      <Box>{f?.title ?? m.findingId}</Box>
                      <Typography variant="caption" color="text.secondary">{f?.actor}</Typography>
                    </TableCell>
                    <TableCell sx={{ fontSize: 12 }}>
                      <Box sx={{ fontFamily: "monospace" }}>{m.tacticId}</Box>
                      <Typography variant="caption" color="text.secondary">{m.tacticName}</Typography>
                    </TableCell>
                    <TableCell sx={{ fontSize: 12 }}>
                      <Box sx={{ fontFamily: "monospace" }}>{m.techniqueId}</Box>
                      <Typography variant="caption" color="text.secondary">{m.techniqueName}</Typography>
                    </TableCell>
                    <TableCell sx={{ fontSize: 12 }}>
                      <Box sx={{ fontFamily: "monospace" }}>{m.countermeasureId}</Box>
                      <Typography variant="caption" color="text.secondary">{m.countermeasureName}</Typography>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Box>
      )}
    </Paper>
  );
}
