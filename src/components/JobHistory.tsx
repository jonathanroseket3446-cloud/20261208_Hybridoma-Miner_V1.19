import React, { useEffect, useState } from "react";
import {
  Trash2,
  ExternalLink,
  Activity,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Download,
  Trash,
} from "lucide-react";
import { JobSummary } from "../types";

interface JobHistoryProps {
  onSelectJob: (jobId: string) => void;
}

export default function JobHistory({ onSelectJob }: JobHistoryProps) {
  const [jobs, setJobs] = useState<JobSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchJobs = async () => {
    try {
      const res = await fetch("/api/jobs");
      const data = await res.json();
      setJobs(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJobs();
    const interval = setInterval(fetchJobs, 5000); // Polling for job updates in history
    return () => clearInterval(interval);
  }, []);

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await fetch(`/api/jobs/${id}`, { method: "DELETE" });
      setJobs((prev) => prev.filter((j) => j.id !== id));
    } catch (e) {
      console.error(e);
    }
  };

  const handleClearAll = async () => {
    if (
      window.confirm(
        "Are you sure you want to delete ALL jobs and their results? This cannot be undone.",
      )
    ) {
      try {
        await fetch("/api/jobs/all", { method: "DELETE" });
        setJobs([]);
      } catch (e) {
        console.error(e);
      }
    }
  };

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Activity className="h-8 w-8 animate-spin text-slate-300" />
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto py-6">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Task History</h1>
          <p className="mt-2 text-sm text-slate-500">
            Manage and revisit your previously executed pipeline runs.
          </p>
        </div>
        {jobs.length > 0 && (
          <div className="flex gap-3">
            <a
              href="/api/jobs/export-all"
              download
              className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-medium rounded-xl transition-colors shadow-sm"
            >
              <Download className="h-4 w-4" /> Export All Data
            </a>
            <button
              onClick={handleClearAll}
              className="flex items-center gap-2 px-4 py-2 bg-red-50 text-red-600 hover:bg-red-100 border border-red-100 text-sm font-medium rounded-xl transition-colors shadow-sm"
            >
              <Trash className="h-4 w-4" /> Clear History
            </button>
          </div>
        )}
      </div>

      {jobs.length === 0 ? (
        <div className="text-center py-20 bg-slate-50 rounded-2xl border border-slate-200 border-dashed">
          <p className="text-slate-500 font-medium">
            No past jobs found in the local environment.
          </p>
        </div>
      ) : (
        <div className="grid gap-4">
          {jobs.map((job) => (
            <div
              key={job.id}
              onClick={() => onSelectJob(job.id)}
              className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm hover:shadow-md cursor-pointer transition-all flex items-center justify-between group"
            >
              <div className="flex items-center gap-6">
                {/* Status indicator */}
                <div className="flex shrink-0">
                  {job.status === "completed" && (
                    <CheckCircle2 className="h-8 w-8 text-emerald-500" />
                  )}
                  {job.status === "running" && (
                    <Activity className="h-8 w-8 text-blue-500 animate-pulse" />
                  )}
                  {job.status === "error" && (
                    <AlertTriangle className="h-8 w-8 text-red-500" />
                  )}
                </div>

                <div>
                  <h3 className="font-semibold text-slate-900 flex items-center gap-2">
                    Analysis Job #{job.id.slice(-6)}
                    {job.status === "running" && (
                      <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 bg-blue-100 px-2 py-0.5 rounded-full">
                        Running
                      </span>
                    )}
                  </h3>
                  <div className="flex items-center gap-4 mt-2 text-sm text-slate-500">
                    <span className="flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />{" "}
                      {new Date(job.startTime).toLocaleString()}
                    </span>
                    <span>•</span>
                    <span className="capitalize">{job.species}</span>
                    <span>•</span>
                    <span className="capitalize">{job.scheme}</span>
                    {job.status === "completed" && (
                      <>
                        <span>•</span>
                        <span className="font-medium text-slate-700">
                          {job.totalFound.toLocaleString()} Sequences
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                {job.status === "completed" && (
                  <a
                    href={`/api/jobs/${job.id}/download`}
                    download
                    onClick={(e) => e.stopPropagation()}
                    className="px-3 py-1.5 text-sm font-medium text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors flex items-center gap-1.5"
                  >
                    <Download className="h-4 w-4" /> Download ZIP
                  </a>
                )}
                <button
                  onClick={() => onSelectJob(job.id)}
                  className="px-3 py-1.5 text-sm font-medium text-blue-600 hover:bg-blue-50 rounded-lg transition-colors flex items-center gap-1.5"
                >
                  <ExternalLink className="h-4 w-4" /> View
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    if (
                      window.confirm(
                        "Are you sure you want to delete this job? This will delete local outcome files.",
                      )
                    ) {
                      handleDelete(job.id, e);
                    }
                  }}
                  className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
