import React from "react";
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
} from "recharts";
import { CheckCircle2, AlertTriangle, Layers } from "lucide-react";
import { JobState } from "../types";

interface DashboardProps {
  job: JobState;
}

const QC_COLORS = {
  Pass: "#22c55e",
  Warning: "#f59e0b",
  Fatal: "#ef4444",
};

const CHAIN_COLORS = {
  IGH: "#3b82f6",
  IGK: "#8b5cf6",
  IGL: "#ec4899",
};

export default function ResultsDashboard({ job }: DashboardProps) {
  if (!job.results) return null;

  const summary = job.results.summary;
  const sequences = job.results.sequences;

  // Process data for QC Pie Chart
  const qcCounts = sequences.reduce(
    (acc, seq) => {
      const key = seq.QC_Status.startsWith("Pass")
        ? "Pass"
        : seq.QC_Status.startsWith("Warning")
          ? "Warning"
          : "Fatal";
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>,
  );

  const qcPieData = Object.entries(qcCounts).map(([name, value]) => ({
    name,
    value,
  }));

  // Chain Distribution
  const chainCounts = sequences.reduce(
    (acc, seq) => {
      const chain = seq.locus || "Unknown";
      acc[chain] = (acc[chain] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>,
  );
  const chainPieData = Object.entries(chainCounts).map(([name, value]) => ({
    name,
    value,
  }));

  // CDR3 Length Distribution
  const cdr3Lengths = sequences.reduce(
    (acc, seq) => {
      if (seq.cdr3_aa) {
        const len = seq.cdr3_aa.length;
        acc[len] = (acc[len] || 0) + 1;
      }
      return acc;
    },
    {} as Record<number, number>,
  );

  const cdr3Data = Object.entries(cdr3Lengths)
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([length, count]) => ({
      length: `${length} AA`,
      count,
    }));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-extrabold tracking-tight text-slate-900">
            Extraction Summary
          </h2>
          <p className="text-base text-slate-600 mt-2">
            Successfully reconstructed {summary.dereplicated} unique functional
            antibody clone(s) from {summary.totalFound} input reads using the{" "}
            {job.species} / {job.scheme} rule-set.
          </p>
        </div>
        <button
          onClick={() => window.open(`/api/jobs/${job.id}/download`, "_blank")}
          className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 text-white text-sm font-semibold rounded-xl hover:bg-indigo-700 transition-colors shadow-sm"
        >
          <Layers className="h-4 w-4" /> Download Results (ZIP)
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        {[
          {
            label: "Raw Input Reads",
            value: summary.totalFound,
            icon: <Layers className="text-indigo-500" />,
          },
          {
            label: "Fully Assembled",
            value: sequences.filter(
              (s) => s.productive === "T" || s.productive === "true",
            ).length,
            icon: <CheckCircle2 className="text-emerald-500" />,
          },
          {
            label: "Unique Sequences",
            value: summary.dereplicated,
            icon: <Layers className="text-purple-500" />,
          },
          {
            label: "Complete Antibodies",
            value: job.results?.pairedAntibodies?.length || 0,
            icon: <CheckCircle2 className="text-blue-500" />,
          },
          {
            label: "Formatting Errors",
            value: sequences.filter(
              (s) =>
                s.QC_Status.includes("Warning") ||
                s.QC_Status.includes("Fatal"),
            ).length,
            icon: <AlertTriangle className="text-amber-500" />,
          },
        ].map((kpi, i) => (
          <div
            key={i}
            className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm transition-all hover:shadow-md"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{kpi.label}</p>
              <div className="p-2 bg-slate-50 rounded-lg">{kpi.icon}</div>
            </div>
            <p className="text-3xl font-black text-slate-900 mt-3">
              {kpi.value.toLocaleString()}
            </p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Chain Distribution Chart */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900 mb-6">
            Chain Type Distribution
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={chainPieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {chainPieData.map((entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={
                        CHAIN_COLORS[entry.name as keyof typeof CHAIN_COLORS] ||
                        "#cbd5e1"
                      }
                    />
                  ))}
                </Pie>
                <RechartsTooltip
                  contentStyle={{
                    borderRadius: "8px",
                    border: "none",
                    boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
                  }}
                />
                <Legend verticalAlign="bottom" height={36} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* QC Status Chart */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900 mb-6">
            Sequence Processing QC
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={qcPieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {qcPieData.map((entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={
                        QC_COLORS[entry.name as keyof typeof QC_COLORS] ||
                        "#cbd5e1"
                      }
                    />
                  ))}
                </Pie>
                <RechartsTooltip
                  contentStyle={{
                    borderRadius: "8px",
                    border: "none",
                    boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
                  }}
                />
                <Legend verticalAlign="bottom" height={36} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {job.results?.pairedAntibodies && job.results.pairedAntibodies.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col mt-6">
          <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50">
            <div>
              <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <Layers className="h-5 w-5 text-indigo-600" />
                Deduplicated Paired Antibodies (Sheet 3)
              </h3>
              <p className="text-sm text-slate-500 mt-1">Unique VH & VL pairings devoid of NA, showing clone frequency across the dataset.</p>
            </div>
            <button
               onClick={() => {
                 const pairs = job.results!.pairedAntibodies;
                 if (!pairs || pairs.length === 0) return;
                 const header = Object.keys(pairs[0]);
                 const csv = [header, ...pairs.map((row: any) => header.map(h => `"${(row[h] || "").toString().replace(/"/g, '""')}"`))]
                   .map(r => r.join(","))
                   .join("\n");
                 const blob = new Blob([csv], { type: "text/csv" });
                 const url = URL.createObjectURL(blob);
                 const a = document.createElement("a");
                 a.href = url;
                 a.download = `Paired_Antibodies_Sheet3_${job.id}.csv`;
                 a.click();
                 URL.revokeObjectURL(url);
               }}
               className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-50 transition"
             >
               <Layers className="h-4 w-4" /> Export CSV
            </button>
          </div>
          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full text-left text-sm text-slate-600 whitespace-nowrap">
              <thead className="text-xs uppercase bg-slate-100 text-slate-600 sticky top-0 z-10">
                <tr>
                  <th className="px-6 py-4 font-semibold">Rep Clone</th>
                  <th className="px-6 py-4 font-semibold">Duplications</th>
                  <th className="px-6 py-4 font-semibold">Antibody Clones</th>
                  <th className="px-6 py-4 font-semibold">Heavy Chain (VH)</th>
                  <th className="px-6 py-4 font-semibold">Light Chain (VL)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {job.results.pairedAntibodies.map((item, idx) => (
                  <tr key={idx} className="hover:bg-indigo-50/30 transition-colors">
                    <td className="px-6 py-4 font-bold text-slate-900 border-r border-slate-100">
                      {item.Antibody_Number}
                    </td>
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center justify-center px-2.5 py-1 rounded-full bg-indigo-100 text-indigo-700 font-bold text-xs">
                        {item.Duplicate_Count}x
                      </span>
                    </td>
                    <td className="px-6 py-4 font-medium text-slate-900 border-r border-slate-100 max-w-[200px] truncate whitespace-normal">
                      {item.Duplicate_Antibody_Numbers}
                    </td>
                    <td className="px-6 py-4 font-mono text-xs max-w-xs truncate" title={item.VH}>
                      {item.VH === "NA" ? <span className="text-slate-400 italic">NA</span> : item.VH}
                    </td>
                    <td className="px-6 py-4 font-mono text-xs max-w-xs truncate" title={item.VL}>
                      {item.VL === "NA" ? <span className="text-slate-400 italic">NA</span> : item.VL}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
