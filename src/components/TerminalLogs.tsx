import React, { useEffect, useRef } from "react";
import { Terminal, CheckCircle2, AlertCircle, XCircle } from "lucide-react";
import { JobState } from "../types";

interface TerminalLogsProps {
  job: JobState;
}

export default function TerminalLogs({ job }: TerminalLogsProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Keep scrolled to bottom
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [job.logs]);

  if (!job.logs) return null;

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl shadow-lg flex flex-col h-full overflow-hidden font-mono text-sm max-w-5xl mx-auto w-full">
      {/* Header */}
      <div className="bg-slate-800 border-b border-slate-700 p-3 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-2 text-slate-300">
          <Terminal className="h-4 w-4" />
          <span className="font-semibold text-xs tracking-wider uppercase">
            Pipeline Execution Logs
          </span>
        </div>
        <div className="flex items-center gap-2">
          <div
            className={`h-2.5 w-2.5 rounded-full ${job.status === "running" ? "bg-blue-500 animate-pulse" : job.status === "completed" ? "bg-emerald-500" : "bg-red-500"}`}
          ></div>
          <span className="text-slate-400 text-xs">
            {job.status === "running"
              ? `Running (${job.progress}%)`
              : job.status.toUpperCase()}
          </span>
        </div>
      </div>

      {/* Terminal Content */}
      <div
        ref={containerRef}
        className="flex-1 overflow-y-auto p-4 space-y-1.5 scroll-smooth"
      >
        {job.logs.map((log, i) => {
          const time = new Date(log.time).toLocaleTimeString("en-US", {
            hour12: false,
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            fractionalSecondDigits: 3,
          } as any);

          return (
            <div key={i} className="flex font-mono leading-relaxed group">
              <span className="w-28 shrink-0 text-slate-500 select-none">
                [{time}]
              </span>
              <span
                className={`w-8 shrink-0 select-none ${
                  log.level === "info"
                    ? "text-blue-400"
                    : log.level === "warn"
                      ? "text-amber-400"
                      : "text-red-400"
                }`}
              >
                {log.level === "info"
                  ? "INFO"
                  : log.level === "warn"
                    ? "WARN"
                    : "ERR!"}
              </span>
              <span
                className={`whitespace-pre-wrap ml-2 ${
                  log.level === "error"
                    ? "text-red-400 font-medium"
                    : log.level === "warn"
                      ? "text-amber-300"
                      : log.message.includes("[√]")
                        ? "text-emerald-400"
                        : log.message.includes("[+]")
                          ? "text-emerald-400"
                          : log.message.includes(">>>")
                            ? "text-purple-300 font-bold"
                            : log.message.includes("==========================")
                              ? "text-slate-400"
                              : "text-slate-300"
                }`}
              >
                {log.message}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
