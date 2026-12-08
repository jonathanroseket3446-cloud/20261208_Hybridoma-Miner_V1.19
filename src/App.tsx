import React, { useState, useEffect } from "react";
import {
  Layers,
  Activity,
  GitMerge,
  FileText,
  Settings,
  UploadCloud,
  Database,
  Dna,
  HelpCircle,
  TerminalSquare,
  Clock,
} from "lucide-react";
import Dashboard from "./components/ResultsDashboard";
import SequenceExplorer from "./components/SequenceExplorer";
import Documentation from "./components/Documentation";
import TerminalLogs from "./components/TerminalLogs";
import NewJob from "./components/NewJob";
import JobHistory from "./components/JobHistory";
import AnnotationPage from "./components/AnnotationPage";
import PairedAntibodies from "./components/PairedAntibodies";
import { cn } from "./lib/utils";
import { JobState } from "./types";

export default function App() {
  const [activeTab, setActiveTab] = useState("new");
  const [currentJob, setCurrentJob] = useState<JobState | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Check if we are opening a sequence annotation in a new tab
  const params = new URLSearchParams(window.location.search);
  if (params.get("jobId") && params.get("seqId")) {
    return <AnnotationPage />;
  }

  // Polling logic for job status
  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    if (currentJob && currentJob.status === "running") {
      interval = setInterval(() => {
        fetch(`/api/jobs/${currentJob.id}`)
          .then((res) => res.json())
          .then((data: JobState) => {
            setCurrentJob(data);
            if (data.status === "completed" || data.status === "error") {
              clearInterval(interval);
              if (data.status === "completed") {
                setActiveTab("dashboard");
              }
            }
          })
          .catch(console.error);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [currentJob?.id, currentJob?.status]);

  const handleStartJob = async (
    files: File[],
    species: string,
    scheme: string,
  ) => {
    setIsSubmitting(true);
    const formData = new FormData();
    files.forEach((file) => {
      formData.append("sequenceFiles", file);
    });
    formData.append("species", species);
    formData.append("scheme", scheme);

    try {
      const res = await fetch("/api/jobs", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();

      // Start Tracking Job
      setCurrentJob({
        id: data.jobId,
        status: "running",
        message: "Uploading...",
        progress: 0,
        startTime: Date.now(),
        species,
        scheme,
        logs: [
          {
            time: Date.now(),
            message: `Uploading ${files.length} file(s)...`,
            level: "info",
          },
        ],
      });
      setActiveTab("logs");
    } catch (e) {
      console.error(e);
      alert("Failed to start job");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSelectJob = async (jobId: string) => {
    try {
      const res = await fetch(`/api/jobs/${jobId}`);
      if (res.ok) {
        const data = await res.json();
        setCurrentJob(data);
        setActiveTab("dashboard");
      }
    } catch (e) {
      console.error(e);
    }
  };

  const navItems = [
    {
      id: "new",
      label: "Sequence Input",
      icon: <UploadCloud className="h-4 w-4" />,
      visible: true,
    },
    {
      id: "logs",
      label: "Engine Processing Logs",
      icon: <TerminalSquare className="h-4 w-4" />,
      visible: !!currentJob,
    },
    {
      id: "explorer",
      label: "Extracted Antibody Sequences",
      icon: <Database className="h-4 w-4" />,
      visible: !!currentJob?.results,
    },
    {
      id: "dashboard",
      label: "Extraction Analytics",
      icon: <Activity className="h-4 w-4" />,
      visible: !!currentJob?.results,
    },
    {
      id: "history",
      label: "Previous Parses",
      icon: <Clock className="h-4 w-4" />,
      visible: true,
    },
    {
      id: "docs",
      label: "Help & Docs",
      icon: <HelpCircle className="h-4 w-4" />,
      visible: true,
    },
  ];

  return (
    <div className="flex h-screen bg-slate-50 font-sans text-slate-900 selection:bg-indigo-100 selection:text-indigo-900">
      {/* Sidebar Navigation */}
      <aside className="w-72 border-r border-slate-200 bg-white flex flex-col hidden md:flex z-10 shadow-[4px_0_24px_-12px_rgba(0,0,0,0.1)]">
        <div className="p-6 border-b border-slate-100">
          <div className="flex items-center gap-3 text-slate-900">
            <div className="bg-indigo-600 p-2 rounded-xl text-white shadow-md shadow-indigo-600/20">
              <Dna className="h-5 w-5 shrink-0" />
            </div>
            <h1 className="text-xl font-black tracking-tight flex items-baseline gap-2">
              Hybridoma<span className="text-indigo-600">Miner</span>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest bg-slate-100 px-1.5 py-0.5 rounded-md">V1.19</span>
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-2 font-medium">
            Full-Length Antibody Sequence Extraction
          </p>
        </div>

        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {navItems
            .filter((i) => i.visible)
            .map((item) => (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={cn(
                  "w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all group relative",
                  activeTab === item.id
                    ? "bg-indigo-50 text-indigo-700"
                    : "text-slate-500 hover:bg-slate-50 hover:text-slate-900",
                )}
              >
                {React.cloneElement(item.icon as React.ReactElement, {
                  className: cn(
                    "shrink-0",
                    activeTab === item.id
                      ? "text-indigo-600"
                      : "text-slate-400 group-hover:text-slate-500",
                  ),
                })}
                {item.label}
                {item.id === "logs" && currentJob?.status === "running" && (
                  <span className="ml-auto flex h-2 w-2 relative">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                  </span>
                )}
              </button>
            ))}
        </nav>

        {/* Running Status Footer */}
        {currentJob?.status === "running" && (
          <div
            onClick={() => setActiveTab("logs")}
            className="p-5 bg-indigo-900 mx-4 mb-4 rounded-2xl cursor-pointer hover:bg-indigo-800 transition-colors shadow-lg shadow-indigo-900/20 text-white"
          >
            <div className="flex items-center justify-between text-xs font-bold mb-3">
              <span>Pipeline Active</span>
              <span className="text-indigo-200">{currentJob.progress}%</span>
            </div>
            <div className="h-1.5 bg-indigo-950 rounded-full overflow-hidden w-full mb-3">
              <div
                className="h-full bg-indigo-400 shadow-[0_0_10px_rgba(129,140,248,0.5)] transition-all duration-300 relative"
                style={{ width: `${currentJob.progress}%` }}
              >
                <div className="absolute top-0 right-0 bottom-0 left-0 bg-white/20 animate-pulse"></div>
              </div>
            </div>
            <p className="text-[11px] text-indigo-200 truncate leading-tight font-mono">
              {currentJob.message}
            </p>
          </div>
        )}
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col h-screen overflow-hidden bg-[#fafafa]">
        <header className="md:hidden border-b border-slate-200 bg-white p-4 flex items-center justify-between">
          <div className="flex items-center gap-2 text-slate-900">
            <Dna className="h-5 w-5 shrink-0 text-indigo-600" />
            <h1 className="text-lg font-black tracking-tight flex items-baseline gap-2">
              Hybridoma<span className="text-indigo-600">Miner</span>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest bg-slate-100 px-1.5 py-0.5 rounded-md">V1.19</span>
            </h1>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-6 md:p-10">
          <div className="max-w-6xl mx-auto w-full h-full">
            {activeTab === "new" && (
              <NewJob onStartJob={handleStartJob} isSubmitting={isSubmitting} />
            )}
            {activeTab === "history" && (
              <JobHistory onSelectJob={handleSelectJob} />
            )}
            {activeTab === "logs" && currentJob && (
              <TerminalLogs job={currentJob} />
            )}
            {activeTab === "dashboard" && currentJob && (
              <Dashboard job={currentJob} />
            )}
            {activeTab === "explorer" && currentJob && (
              <SequenceExplorer job={currentJob} />
            )}
            {activeTab === "docs" && <Documentation />}
          </div>
        </div>
      </main>
    </div>
  );
}
