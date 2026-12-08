import React, { useState } from "react";
import { Download, Layers } from "lucide-react";
import { JobState } from "../types";

export default function PairedAntibodies({ job }: { job: JobState }) {
  const [search, setSearch] = useState("");
  const pairs = job.results?.pairedAntibodies || [];

  const filtered = pairs.filter((p: any) =>
    (p.Heavy_Sequence_ID || "").toLowerCase().includes(search.toLowerCase()) ||
    (p.Light_Sequence_ID || "").toLowerCase().includes(search.toLowerCase())
  );

  const handleDownloadCSV = () => {
    if (pairs.length === 0) return;
    const header = Object.keys(pairs[0]);
    const csvT = [header, ...filtered.map((row: any) => header.map(h => row[h]))]
      .map(r => r.join(","))
      .join("\n");
    
    const blob = new Blob([csvT], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Paired_Antibodies_${job.id}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-sm flex flex-col h-full overflow-hidden">
      <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50/50">
        <div className="flex items-center gap-2">
          <input
            type="text"
            placeholder="Search Sequence IDs..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-64 px-3 py-2 text-sm border-slate-200 rounded-lg shadow-sm focus:border-indigo-500 focus:ring-indigo-500 border outline-none bg-white"
          />
        </div>
        <div className="flex items-center gap-4">
          <span className="text-sm text-slate-500">Showing {filtered.length} assemblies</span>
          <button
            onClick={handleDownloadCSV}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 transition"
          >
            <Download className="h-4 w-4" /> Download CSV
          </button>
        </div>
      </div>
      <div className="flex-1 overflow-auto custom-scrollbar">
        <table className="w-full text-left text-sm text-slate-600 whitespace-nowrap">
          <thead className="text-xs uppercase bg-slate-50 text-slate-500 sticky top-0 z-10 shadow-sm">
            <tr>
               {pairs.length > 0 && Object.keys(pairs[0]).map(k => (
                 <th key={k} className="px-4 py-3 font-semibold">{k.replace(/_/g, ' ')}</th>
               ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {filtered.map((row: any, i: number) => (
              <tr key={i} className="hover:bg-slate-50 transition-colors">
                {Object.keys(pairs[0]).map(k => (
                  <td key={k} className="px-4 py-3 border-b border-slate-50 truncate max-w-[200px]" title={row[k]}>
                    {row[k]}
                  </td>
                ))}
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={10} className="px-6 py-16 text-center text-slate-500 bg-white">
                  <div className="flex flex-col items-center justify-center space-y-3">
                    <Layers className="h-10 w-10 text-slate-200" />
                    <p className="text-base text-slate-600 font-medium">No assemblies match criteria.</p>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
