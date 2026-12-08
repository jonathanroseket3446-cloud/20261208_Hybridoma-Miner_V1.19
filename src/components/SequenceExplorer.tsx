import React, { useState, useMemo } from "react";
import {
  Search,
  Filter,
  CheckCircle2,
  AlertTriangle,
  XOctagon,
  Download,
  Edit3,
  Save,
  ArrowUpDown,
  AlignLeft,
} from "lucide-react";
import { JobState, SequenceRecord } from "../types";
import { cn } from "../lib/utils";
import * as Dialog from "@radix-ui/react-dialog";

interface ExplorerProps {
  job: JobState;
}

export default function SequenceExplorer({ job }: ExplorerProps) {
  const [search, setSearch] = useState("");
  const [filterQC, setFilterQC] = useState<string>("all");
  const [sortConfig, setSortConfig] = useState<{
    key: keyof SequenceRecord;
    direction: "asc" | "desc";
  } | null>(null);

  const [sequences, setSequences] = useState(job.results?.sequences || []);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editData, setEditData] = useState<Partial<SequenceRecord>>({});

  const [viewSequence, setViewSequence] = useState<SequenceRecord | null>(null);
  const [abnumberAnnotation, setAbnumberAnnotation] = useState<any>(null);
  const [igblastReport, setIgblastReport] = useState<string | null>(null);
  const [loadingIgblast, setLoadingIgblast] = useState(false);
  const [loadingAnnotation, setLoadingAnnotation] = useState(false);

  // Sync state if job ref changes
  React.useEffect(() => {
    setSequences(job.results?.sequences || []);
  }, [job.results]);

  React.useEffect(() => {
    if (viewSequence) {
      setIgblastReport(null);
      setAbnumberAnnotation(null);
      setLoadingAnnotation(true);
      const fullSeq = viewSequence.Final_Sequence || viewSequence.Final_sequence || viewSequence.Matched_Frame_Seq || "";
      if (fullSeq) {
         fetch(`/api/annotate?sequence=${encodeURIComponent(fullSeq)}&scheme=${job.scheme || "imgt"}`)
           .then(r => r.json())
           .then(data => {
              if (!data.error) setAbnumberAnnotation(data);
              setLoadingAnnotation(false);
           })
           .catch(() => setLoadingAnnotation(false));
      } else {
         setLoadingAnnotation(false);
      }
    }
  }, [viewSequence, job.scheme]);

  const filteredData = useMemo(() => {
    let result = [...sequences].filter((seq) => {
      const matchesSearch =
        seq.sequence_id.toLowerCase().includes(search.toLowerCase()) ||
        seq.v_call.toLowerCase().includes(search.toLowerCase()) ||
        seq.cdr3_aa.toLowerCase().includes(search.toLowerCase());

      const qcCategory = seq.QC_Status.startsWith("Pass")
        ? "pass"
        : seq.QC_Status.startsWith("Warning")
          ? "warning"
          : "fatal";

      const matchesQC = filterQC === "all" || qcCategory === filterQC;

      return matchesSearch && matchesQC;
    });

    if (sortConfig) {
      result.sort((a, b) => {
        const valA = a[sortConfig.key] || "";
        const valB = b[sortConfig.key] || "";

        if (valA < valB) return sortConfig.direction === "asc" ? -1 : 1;
        if (valA > valB) return sortConfig.direction === "asc" ? 1 : -1;
        return 0;
      });
    }

    return result;
  }, [sequences, search, filterQC, sortConfig]);

  const requestSort = (key: keyof SequenceRecord) => {
    let direction: "asc" | "desc" = "asc";
    if (
      sortConfig &&
      sortConfig.key === key &&
      sortConfig.direction === "asc"
    ) {
      direction = "desc";
    }
    setSortConfig({ key, direction });
  };

  const startEdit = (seq: SequenceRecord) => {
    setEditingId(seq.sequence_id);
    setEditData({
      cdr3_aa: seq.cdr3_aa,
      QC_Status: seq.QC_Status,
      v_call: seq.v_call,
      j_call: seq.j_call,
    });
  };

  const saveEdit = async () => {
    if (!editingId) return;
    try {
      const res = await fetch(`/api/jobs/${job.id}/sequences/${editingId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editData),
      });
      if (res.ok) {
        const data = await res.json();
        setSequences((prev) =>
          prev.map((s) => (s.sequence_id === editingId ? data.sequence : s)),
        );
      }
    } catch (e) {
      console.error("Failed to save sequence", e);
    }
    setEditingId(null);
  };

  const getFinalSeq = (seq: any) => {
    let val = seq.Final_Sequence || seq.Final_sequence || "";
    if (!val || val.trim() === "" || val.toLowerCase() === "nan") {
      val = seq.Cut_Sequence || "";
    }
    return val;
  };

  const handleDownloadCSV = () => {
    if (!job.results) return;
    const header = [
      "sequence_id",
      "locus",
      "productive",
      "rev_comp",
      "complete_vdj",
      "v_call",
      "d_call",
      "j_call",
      "sequence_alignment",
      "Matched_Frame_Seq",
      "Validated_AA",
      "Final_Sequence",
      "Abnumber_CDR3",
      "Translation_Frame",
      "QC_Status",
    ];
    const rows = filteredData.map((seq) => [
      `"${seq.sequence_id || ""}"`,
      `"${seq.locus || ""}"`,
      `"${seq.productive || ""}"`,
      `"${seq.rev_comp || ""}"`,
      `"${seq.complete_vdj || ""}"`,
      `"${seq.v_call || ""}"`,
      `"${seq.d_call || ""}"`,
      `"${seq.j_call || ""}"`,
      `"${seq.sequence_alignment || ""}"`,
      `"${seq.Matched_Frame_Seq || ""}"`,
      `"${seq.Validated_AA || ""}"`,
      `"${getFinalSeq(seq)}"`,
      `"${seq.Abnumber_CDR3 || seq.cdr3_aa || ""}"`,
      `"${seq.Translation_Frame || ""}"`,
      `"${seq.QC_Status || ""}"`,
    ]);
    const csvText = [header, ...rows].map((row) => row.join(",")).join("\n");
    const blob = new Blob([csvText], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sequences_${job.id}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadZIP = () => {
    window.open(`/api/jobs/${job.id}/download`, "_blank");
  };

  const fetchIgblastReport = async (seqId: string) => {
    setLoadingIgblast(true);
    setIgblastReport(null);
    try {
      const res = await fetch(
        `/api/jobs/${job.id}/sequences/${seqId}/alignment`,
      );
      if (res.ok) {
        const data = await res.json();
        setIgblastReport(data.alignment);
      } else {
        setIgblastReport(
          "No IgBLAST alignment data available for this sequence.",
        );
      }
    } catch (e) {
      setIgblastReport("Error fetching IgBLAST report.");
    }
    setLoadingIgblast(false);
  };

  // Function to correctly split final sequence into pre-CDR3, CDR3, and FWR4
  const renderSequenceParts = (seq: SequenceRecord) => {
    const fullSeq = seq.Final_Sequence || seq.Final_sequence || seq.Matched_Frame_Seq || "";
    const cdr3 = seq.Abnumber_CDR3 || seq.cdr3_aa || "";

    if (!fullSeq) {
      return <span className="text-slate-300 ml-2">Sequence unmapped</span>;
    }

    if (fullSeq && cdr3 && fullSeq.includes(cdr3)) {
      const parts = fullSeq.split(cdr3);
      const preCdr3 = parts[0];
      const postCdr3 = parts[1] || "";
      
      const segmentMap = [
        { name: "Pre-CDR3", value: preCdr3, colorClass: "text-slate-300", labelClass: "text-slate-500 border-slate-700" },
        { name: "CDR3", value: cdr3, colorClass: "text-purple-300 bg-purple-900/40", labelClass: "text-purple-400 border-purple-900/50" },
        { name: "FWR4", value: postCdr3, colorClass: "text-slate-300", labelClass: "text-slate-500 border-slate-700" }
      ];

      return (
        <div className="flex font-mono text-sm whitespace-nowrap overflow-x-auto pb-2 items-end">
          {segmentMap.map((seg, idx) => (
            seg.value ? (
              <div key={idx} className="flex flex-col mx-0.5 group">
                <span className={`text-[10px] font-bold mb-1 border-b pb-1 px-1 transition-colors ${seg.labelClass}`}>
                  {seg.name}
                </span>
                <span className={`px-1 py-0.5 rounded-sm font-medium tracking-wide ${seg.colorClass}`}>
                  {seg.value}
                </span>
              </div>
            ) : null
          ))}
        </div>
      );
    }
    
    // Fallback if sequence exists but CDR3 does not match exactly
    return (
      <div className="flex flex-col mx-0.5">
        <span className="text-[10px] text-slate-500 mb-1 border-b border-slate-700 pb-1 px-1">Raw Unsegmented Sequence</span>
        <span className="text-slate-300 ml-2">{fullSeq}</span>
      </div>
    );
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-sm flex flex-col h-full overflow-hidden">
      {/* Toolbar */}
      <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50/50">
        <div className="flex items-center gap-2">
          <div className="relative w-64">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search ID, Gene, CDR3..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-sm border-slate-200 rounded-lg shadow-sm focus:border-blue-500 focus:ring-blue-500 border outline-none bg-white transition-all"
            />
          </div>

          <select
            value={filterQC}
            onChange={(e) => setFilterQC(e.target.value)}
            className="text-sm border-slate-200 rounded-lg shadow-sm focus:border-blue-500 focus:ring-blue-500 py-2 px-3 border outline-none bg-white transition-all"
          >
            <option value="all">All QC States</option>
            <option value="pass">Pass Only</option>
            <option value="warning">Warn Only</option>
            <option value="fatal">Fatal Only</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <div className="text-sm text-slate-500 mr-4">
            Showing {filteredData.length} sequences
          </div>
          <button
            onClick={handleDownloadZIP}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 transition-colors shadow-sm"
          >
            <Download className="h-4 w-4" /> Download ZIP
          </button>
          <button
            onClick={handleDownloadCSV}
            className="flex items-center gap-2 px-4 py-2 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 transition-colors shadow-sm"
          >
            <Download className="h-4 w-4" /> Export CSV
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="flex-1 overflow-auto custom-scrollbar">
        <table className="w-full text-left text-sm text-slate-600 whitespace-nowrap">
          <thead className="text-xs uppercase bg-slate-50 text-slate-500 relative">
            <tr>
              <th
                className="px-4 py-4 font-semibold cursor-pointer select-none hover:bg-slate-100 sticky top-0 left-0 bg-slate-50 z-40 shadow-[4px_0_10px_-4px_rgba(0,0,0,0.1)] before:content-[''] before:absolute before:bottom-0 before:left-0 before:right-0 before:border-b before:border-slate-200"
                onClick={() => requestSort("sequence_id")}
              >
                <div className="flex items-center gap-1">
                  Sequence ID <ArrowUpDown className="h-3 w-3 text-slate-400" />
                </div>
              </th>
              <th
                className="px-4 py-4 font-semibold cursor-pointer select-none hover:bg-slate-100 sticky top-0 bg-slate-50 z-30 before:content-[''] before:absolute before:bottom-0 before:left-0 before:right-0 before:border-b before:border-slate-200"
                onClick={() => requestSort("locus")}
              >
                <div className="flex items-center gap-1">
                  Locus <ArrowUpDown className="h-3 w-3 text-slate-400" />
                </div>
              </th>

              <th className="px-4 py-4 font-semibold sticky top-0 bg-slate-50 z-30 before:content-[''] before:absolute before:bottom-0 before:left-0 before:right-0 before:border-b before:border-slate-200">
                Prod-
                <br />
                uctive
              </th>
              <th className="px-4 py-4 font-semibold sticky top-0 bg-slate-50 z-30 before:content-[''] before:absolute before:bottom-0 before:left-0 before:right-0 before:border-b before:border-slate-200">
                Rev
                <br />
                Comp
              </th>
              <th className="px-4 py-4 font-semibold sticky top-0 bg-slate-50 z-30 before:content-[''] before:absolute before:bottom-0 before:left-0 before:right-0 before:border-b before:border-slate-200">
                Complete
                <br />
                VDJ
              </th>
              <th
                className="px-4 py-4 font-semibold cursor-pointer select-none hover:bg-slate-100 sticky top-0 bg-slate-50 z-30 before:content-[''] before:absolute before:bottom-0 before:left-0 before:right-0 before:border-b before:border-slate-200"
                onClick={() => requestSort("v_call")}
              >
                <div className="flex items-center gap-1">
                  V Gene <ArrowUpDown className="h-3 w-3 text-slate-400" />
                </div>
              </th>
              <th className="px-4 py-4 font-semibold sticky top-0 bg-slate-50 z-30 before:content-[''] before:absolute before:bottom-0 before:left-0 before:right-0 before:border-b before:border-slate-200">D Gene</th>
              <th
                className="px-4 py-4 font-semibold cursor-pointer select-none hover:bg-slate-100 sticky top-0 bg-slate-50 z-30 before:content-[''] before:absolute before:bottom-0 before:left-0 before:right-0 before:border-b before:border-slate-200"
                onClick={() => requestSort("j_call")}
              >
                <div className="flex items-center gap-1">
                  J Gene <ArrowUpDown className="h-3 w-3 text-slate-400" />
                </div>
              </th>
              <th className="px-4 py-4 font-semibold max-w-[150px] sticky top-0 bg-slate-50 z-30 before:content-[''] before:absolute before:bottom-0 before:left-0 before:right-0 before:border-b before:border-slate-200">
                Seq Alignment
              </th>
              <th className="px-4 py-4 font-semibold max-w-[150px] sticky top-0 bg-slate-50 z-30 before:content-[''] before:absolute before:bottom-0 before:left-0 before:right-0 before:border-b before:border-slate-200">
                Matched Frame Seq
              </th>
              <th className="px-4 py-4 font-semibold max-w-[150px] sticky top-0 bg-slate-50 z-30 before:content-[''] before:absolute before:bottom-0 before:left-0 before:right-0 before:border-b before:border-slate-200">
                Validated AA
              </th>
              <th className="px-4 py-4 font-semibold max-w-[150px] sticky top-0 bg-slate-50 z-30 before:content-[''] before:absolute before:bottom-0 before:left-0 before:right-0 before:border-b before:border-slate-200">
                Final Sequence
              </th>
              <th className="px-4 py-4 font-semibold sticky top-0 bg-slate-50 z-30 before:content-[''] before:absolute before:bottom-0 before:left-0 before:right-0 before:border-b before:border-slate-200">Abnumber CDR3</th>
              <th className="px-4 py-4 font-semibold sticky top-0 bg-slate-50 z-30 before:content-[''] before:absolute before:bottom-0 before:left-0 before:right-0 before:border-b before:border-slate-200">
                Trans.
                <br />
                Frame
              </th>
              <th
                className="px-4 py-4 font-semibold cursor-pointer select-none hover:bg-slate-100 sticky top-0 bg-slate-50 z-30 before:content-[''] before:absolute before:bottom-0 before:left-0 before:right-0 before:border-b before:border-slate-200"
                onClick={() => requestSort("QC_Status")}
              >
                <div className="flex items-center gap-1">
                  QC Flag <ArrowUpDown className="h-3 w-3 text-slate-400" />
                </div>
              </th>
              <th className="px-4 py-4 font-semibold text-right sticky right-0 bg-slate-50 shadow-[-4px_0_10px_-4px_rgba(0,0,0,0.1)]">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {filteredData.map((seq) => {
              const isPass = seq.QC_Status.startsWith("Pass");
              const isWarn = seq.QC_Status.startsWith("Warning");
              const isEditing = editingId === seq.sequence_id;

              return (
                <tr
                  key={seq.sequence_id}
                  className="hover:bg-slate-50 group transition-colors"
                >
                  <td className="px-4 py-3 font-medium text-slate-900 border-b border-slate-50 sticky left-0 bg-white shadow-[4px_0_10px_-4px_rgba(0,0,0,0.1)] z-10 group-hover:bg-slate-50 transition-colors">
                    {seq.sequence_id}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs border-b border-slate-50">
                    {seq.locus}
                  </td>

                  <td className="px-4 py-3 font-mono text-xs border-b border-slate-50">
                    <span
                      className={cn(
                        "px-1.5 py-0.5 rounded text-[10px] font-bold",
                        seq.productive === "T" ||
                          seq.productive === "true" ||
                          seq.productive === "Yes"
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-red-100 text-red-700",
                      )}
                    >
                      {seq.productive}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs border-b border-slate-50">
                    {seq.rev_comp}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs border-b border-slate-50">
                    {seq.complete_vdj}
                  </td>
                  <td className="px-4 py-3 border-b border-slate-50">
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-blue-50 text-blue-700 border border-blue-100 whitespace-nowrap">
                      {seq.v_call}
                    </span>
                  </td>
                  <td className="px-4 py-3 border-b border-slate-50">
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-700 border border-slate-200 whitespace-nowrap">
                      {seq.d_call || "-"}
                    </span>
                  </td>
                  <td className="px-4 py-3 border-b border-slate-50">
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-700 border border-slate-200 whitespace-nowrap">
                      {seq.j_call}
                    </span>
                  </td>
                  <td
                    className="px-4 py-3 max-w-[150px] truncate border-b border-slate-50 font-mono text-xs"
                    title={seq.sequence_alignment}
                  >
                    {seq.sequence_alignment || "-"}
                  </td>
                  <td
                    className="px-4 py-3 max-w-[150px] truncate border-b border-slate-50"
                    title={seq.Matched_Frame_Seq}
                  >
                    {seq.Matched_Frame_Seq || "-"}
                  </td>
                  <td
                    className="px-4 py-3 max-w-[150px] truncate border-b border-slate-50"
                    title={seq.Validated_AA}
                  >
                    {seq.Validated_AA || "-"}
                  </td>
                  <td
                    className="px-4 py-3 font-mono text-xs max-w-[150px] truncate text-slate-700 border-b border-slate-50"
                    title={getFinalSeq(seq)}
                  >
                    {getFinalSeq(seq) || "-"}
                  </td>
                  <td className="px-4 py-3 border-b border-slate-50">
                    {isEditing ? (
                      <input
                        type="text"
                        value={editData.cdr3_aa}
                        onChange={(e) =>
                          setEditData({ ...editData, cdr3_aa: e.target.value })
                        }
                        className="border border-blue-300 px-2 py-1 rounded w-32 outline-none focus:ring-1 focus:ring-blue-500 font-mono text-xs"
                      />
                    ) : (
                      <div className="text-xs font-bold text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded inline-block w-fit font-mono whitespace-nowrap">
                        {seq.Abnumber_CDR3 || seq.cdr3_aa}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 border-b border-slate-50 font-mono text-xs">
                    {seq.Translation_Frame || "1"}
                  </td>
                  <td className="px-4 py-3 border-b border-slate-50">
                    {isEditing ? (
                      <select
                        value={editData.QC_Status}
                        onChange={(e) =>
                          setEditData({
                            ...editData,
                            QC_Status: e.target.value,
                          })
                        }
                        className="border border-blue-300 px-2 py-1 rounded w-32 outline-none text-xs"
                      >
                        <option value="Pass">Pass</option>
                        <option value="Warning_Contains_Unknown_X">
                          Warning: Has X
                        </option>
                        <option value="Fatal_No_CDR3">Fatal: No CDR3</option>
                      </select>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        {isPass && (
                          <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                        )}
                        {isWarn && (
                          <AlertTriangle className="h-4 w-4 text-amber-500" />
                        )}
                        {!isPass && !isWarn && (
                          <XOctagon className="h-4 w-4 text-red-500" />
                        )}
                        <span
                          className={cn(
                            "text-xs font-medium min-w-[200px] whitespace-normal flex-1",
                            isPass
                              ? "text-emerald-700"
                              : isWarn
                                ? "text-amber-700"
                                : "text-red-700",
                          )}
                          title={seq.QC_Status}
                        >
                          {seq.QC_Status}
                        </span>
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right sticky right-0 bg-slate-50 border-b border-slate-100 shadow-[-4px_0_10px_-4px_rgba(0,0,0,0.1)]">
                    {isEditing ? (
                      <button
                        onClick={saveEdit}
                        className="text-blue-600 hover:text-blue-700 inline-flex items-center gap-1 font-medium bg-blue-50 px-2 py-1 rounded-lg text-xs"
                      >
                        <Save className="h-3 w-3" /> Save
                      </button>
                    ) : (
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => window.open(`/?jobId=${job.id}&seqId=${seq.sequence_id}`, "_blank", "noopener,noreferrer")}
                          className="text-indigo-600 hover:text-indigo-800 hover:bg-indigo-100 px-2 py-1 rounded transition-colors flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider"
                        >
                          <AlignLeft className="h-3 w-3" /> Annotate
                        </button>
                        <button
                          onClick={() => startEdit(seq)}
                          className="text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors p-1"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}

            {filteredData.length === 0 && (
              <tr>
                <td
                  colSpan={7}
                  className="px-6 py-16 text-center text-slate-500 bg-white"
                >
                  <div className="flex flex-col items-center justify-center space-y-3">
                    <Filter className="h-10 w-10 text-slate-200" />
                    <p className="text-base text-slate-600 font-medium">
                      No sequences match criteria
                    </p>
                    <p className="text-sm">
                      Try adjusting your search or QC status filter.
                    </p>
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
