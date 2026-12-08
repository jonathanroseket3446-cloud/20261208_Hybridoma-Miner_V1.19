import React, { useState, useEffect } from "react";
import { SequenceRecord } from "../types";
import { ArrowLeft, ZoomIn, ZoomOut } from "lucide-react";

export default function AnnotationPage() {
  const [jobId, setJobId] = useState<string | null>(null);
  const [seqId, setSeqId] = useState<string | null>(null);
  const [sequence, setSequence] = useState<SequenceRecord | null>(null);
  const [abnumberAnnotation, setAbnumberAnnotation] = useState<any>(null);
  const [igblastReport, setIgblastReport] = useState<string | null>(null);
  const [loadingAnnotation, setLoadingAnnotation] = useState(false);
  const [loadingIgblast, setLoadingIgblast] = useState(false);
  const [scheme, setScheme] = useState("imgt");
  const [error, setError] = useState<string | null>(null);
  const [fontSize, setFontSize] = useState<number>(14);

  const increaseFont = () => setFontSize(prev => Math.min(prev + 2, 28));
  const decreaseFont = () => setFontSize(prev => Math.max(prev - 2, 10));

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const j = params.get("jobId");
    const s = params.get("seqId");
    if (j && s) {
      setJobId(j);
      setSeqId(s);
      fetch(`/api/jobs/${j}`)
        .then((res) => res.json())
        .then((data) => {
          setScheme(data.scheme || "imgt");
          const seq = data.results?.sequences?.find((sc: any) => sc.sequence_id === s);
          if (seq) {
            setSequence(seq);
          } else {
            setError("Sequence not found.");
          }
        })
        .catch(() => setError("Failed to load job details."));
    } else {
      setError("Missing sequence context.");
    }
  }, []);

  useEffect(() => {
    if (sequence) {
      setLoadingAnnotation(true);
      const fullSeq = sequence.Final_Sequence || sequence.Final_sequence || sequence.Matched_Frame_Seq || "";
      if (fullSeq) {
        fetch(`/api/annotate?sequence=${encodeURIComponent(fullSeq)}&scheme=${scheme}`)
          .then((r) => r.json())
          .then((data) => {
            if (!data.error) setAbnumberAnnotation(data);
            setLoadingAnnotation(false);
          })
          .catch(() => setLoadingAnnotation(false));
      } else {
        setLoadingAnnotation(false);
      }
    }
  }, [sequence, scheme]);

  const fetchIgblastReport = async () => {
    if (!jobId || !seqId) return;
    setLoadingIgblast(true);
    setIgblastReport(null);
    try {
      const res = await fetch(`/api/jobs/${jobId}/sequences/${seqId}/alignment`);
      if (res.ok) {
        const data = await res.json();
        setIgblastReport(data.alignment);
      } else {
        setIgblastReport("No IgBLAST alignment data available for this sequence.");
      }
    } catch (e) {
      setIgblastReport("Error fetching IgBLAST report.");
    }
    setLoadingIgblast(false);
  };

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
        { name: "FWR4", value: postCdr3, colorClass: "text-slate-300", labelClass: "text-slate-500 border-slate-700" },
      ];

      return (
        <div className="flex font-mono text-sm whitespace-nowrap overflow-x-auto pb-2 items-end">
          {segmentMap.map((seg, idx) =>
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
          )}
        </div>
      );
    }

    return (
      <div className="flex flex-col mx-0.5">
        <span className="text-[10px] text-slate-500 mb-1 border-b border-slate-700 pb-1 px-1">Raw Unsegmented Sequence</span>
        <span className="text-slate-300 ml-2">{fullSeq}</span>
      </div>
    );
  };

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="bg-red-50 text-red-600 p-6 rounded-xl font-medium">{error}</div>
      </div>
    );
  }

  if (!sequence) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-slate-500 font-medium animate-pulse">Loading Sequence Data...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <div className="border-b border-slate-200 px-6 sm:px-10 py-5 flex items-center justify-between sticky top-0 bg-white/90 backdrop-blur-md z-10">
        <div>
          <button 
            onClick={() => window.close()}
            className="flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-slate-800 transition-colors mb-2"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Workspace
          </button>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Annotation Map: <span className="text-indigo-600">{sequence.sequence_id}</span>
          </h1>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1 bg-slate-100 rounded-lg p-1">
            <button onClick={decreaseFont} className="p-1 text-slate-500 hover:text-slate-800 hover:bg-white rounded transition">
              <ZoomOut className="h-4 w-4" />
            </button>
            <span className="text-xs font-medium font-mono text-slate-600 w-8 text-center">{fontSize}px</span>
            <button onClick={increaseFont} className="p-1 text-slate-500 hover:text-slate-800 hover:bg-white rounded transition">
              <ZoomIn className="h-4 w-4" />
            </button>
          </div>
          <button
            onClick={fetchIgblastReport}
            className="text-sm px-4 py-2 bg-indigo-50 text-indigo-700 border border-indigo-100 rounded-lg font-medium hover:bg-indigo-100 transition-colors"
          >
            {loadingIgblast ? "Loading..." : "Fetch Format3 Output"}
          </button>
        </div>
      </div>

      <div className="max-w-6xl mx-auto py-8 px-6 sm:px-10 space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-6 rounded-2xl bg-slate-50 border border-slate-100">
            <p className="text-xs text-slate-500 font-bold uppercase tracking-wider mb-2">V Gene Call</p>
            <p className="text-xl font-semibold text-slate-900">{sequence.v_call}</p>
          </div>
          <div className="p-6 rounded-2xl bg-slate-50 border border-slate-100">
            <p className="text-xs text-slate-500 font-bold uppercase tracking-wider mb-2">D Gene Call</p>
            <p className="text-xl font-semibold text-slate-900">{sequence.d_call || "N/A"}</p>
          </div>
          <div className="p-6 rounded-2xl bg-slate-50 border border-slate-100">
            <p className="text-xs text-slate-500 font-bold uppercase tracking-wider mb-2">J Gene Call</p>
            <p className="text-xl font-semibold text-slate-900">{sequence.j_call}</p>
          </div>
        </div>

        <div>
          <h4 className="text-lg font-bold text-slate-900 mb-4">Structural Annotation Map</h4>
          <div className="bg-slate-900 rounded-2xl p-6 overflow-auto shadow-sm resize min-h-[150px] min-w-[300px]" style={{ fontSize: `${fontSize}px` }}>
            {loadingAnnotation ? (
              <div className="text-slate-400 text-sm animate-pulse flex items-center gap-2 font-mono">
                <span className="w-4 h-4 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin"></span>
                Running abnumber annotation engine...
              </div>
            ) : abnumberAnnotation ? (
              <div className="flex font-mono text-sm sm:text-base whitespace-nowrap overflow-x-auto pb-4 items-end">
                {[
                  { name: "FR1", value: abnumberAnnotation.FR1, colorClass: "text-slate-300", labelClass: "text-slate-500 border-slate-700" },
                  { name: "CDR1", value: abnumberAnnotation.CDR1, colorClass: "text-cyan-300 bg-cyan-900/30", labelClass: "text-cyan-400 border-cyan-900/50" },
                  { name: "FR2", value: abnumberAnnotation.FR2, colorClass: "text-slate-300", labelClass: "text-slate-500 border-slate-700" },
                  { name: "CDR2", value: abnumberAnnotation.CDR2, colorClass: "text-amber-300 bg-amber-900/30", labelClass: "text-amber-400 border-amber-900/50" },
                  { name: "FR3", value: abnumberAnnotation.FR3, colorClass: "text-slate-300", labelClass: "text-slate-500 border-slate-700" },
                  { name: "CDR3", value: abnumberAnnotation.CDR3, colorClass: "text-purple-300 bg-purple-900/40", labelClass: "text-purple-400 border-purple-900/50" },
                  { name: "FR4", value: abnumberAnnotation.FR4, colorClass: "text-slate-300", labelClass: "text-slate-500 border-slate-700" },
                ].map((seg, idx) =>
                  seg.value ? (
                    <div key={idx} className="flex flex-col mx-1 group">
                      <span className={`text-[11px] font-bold mb-1.5 border-b pb-1.5 px-1.5 transition-colors ${seg.labelClass}`}>
                        {seg.name}
                      </span>
                      <span className={`px-1.5 py-1 rounded-md font-medium tracking-wide ${seg.colorClass}`}>
                        {seg.value}
                      </span>
                    </div>
                  ) : null
                )}
              </div>
            ) : (
              renderSequenceParts(sequence)
            )}
          </div>
        </div>

        {igblastReport && (
          <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
            <h4 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
              IgBLAST Alignment Format3 Output
            </h4>
            <div className="bg-slate-900 border border-slate-800 rounded-2xl flex flex-col overflow-hidden shadow-inner relative max-h-[800px] min-h-[300px] min-w-[300px] resize" style={{ fontSize: `${fontSize}px` }}>
              <div className="sticky top-0 left-0 right-0 h-10 bg-slate-800/90 flex items-center px-5 border-b border-slate-700 backdrop-blur-md z-10 shrink-0">
                <div className="flex gap-2">
                  <div className="w-3 h-3 rounded-full bg-red-400"></div>
                  <div className="w-3 h-3 rounded-full bg-amber-400"></div>
                  <div className="w-3 h-3 rounded-full bg-emerald-400"></div>
                </div>
                <span className="ml-4 text-xs font-mono font-medium text-slate-400">alignment.txt</span>
              </div>
              <div className="p-6 overflow-auto flex-1 custom-scrollbar">
                <pre className="font-mono text-emerald-400 whitespace-pre leading-relaxed font-medium">
                  {igblastReport.replace(/\\n/g, "\n")}
                </pre>
              </div>
            </div>
          </div>
        )}

        <div className="pb-20">
          <h4 className="text-lg font-bold text-slate-900 mb-4">Raw Translated Complete Sequence</h4>
          <div className="p-6 bg-slate-50 border border-slate-200 rounded-2xl font-mono break-all text-slate-700 leading-relaxed shadow-sm min-h-[100px] min-w-[300px] resize overflow-auto" style={{ fontSize: `${fontSize}px` }}>
            {sequence.Matched_Frame_Seq || "N/A"}
          </div>
        </div>
      </div>
    </div>
  );
}
