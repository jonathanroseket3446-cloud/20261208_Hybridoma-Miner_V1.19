import React, { useState, useCallback } from "react";
import { useDropzone } from "react-dropzone";
import {
  UploadCloud,
  Play,
  Settings2,
  FileText,
  AlertCircle,
  Loader2,
  AlignLeft,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface NewJobProps {
  onStartJob: (files: File[], species: string, scheme: string) => void;
  isSubmitting: boolean;
}

export default function NewJob({ onStartJob, isSubmitting }: NewJobProps) {
  const [files, setFiles] = useState<File[]>([]);
  const [inputText, setInputText] = useState("");
  const [species, setSpecies] = useState("mouse");
  const [scheme, setScheme] = useState("kabat");
  const [inputMode, setInputMode] = useState<"text" | "file">("text");

  const onDrop = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles.length > 0) {
      setFiles((prev) => [...prev, ...acceptedFiles]);
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    maxFiles: 0,
    accept: {
      "text/plain": [".fasta", ".fa", ".txt"],
    },
  } as any);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if ((files.length > 0 || inputText.trim()) && !isSubmitting) {
      let submitFiles = [...files];

      if (inputText.trim()) {
        const textFile = new File([inputText], "pasted_sequences.fasta", {
          type: "text/plain",
        });
        submitFiles.push(textFile);
      }

      onStartJob(submitFiles, species, scheme);
    }
  };

  const removeFile = (index: number, e: React.MouseEvent) => {
    e.stopPropagation();
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h2 className="text-3xl font-extrabold tracking-tight text-slate-900">
          Antibody Sequence Extraction
        </h2>
        <p className="mt-2 text-base text-slate-600">
          Paste your raw DNA/Protein FASTA sequences or upload your bulk files.
          The pipeline will extract, translate, and assemble complete,
          fully-annotated antibody sequences.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="flex border-b border-slate-200">
            <button
              type="button"
              onClick={() => setInputMode("text")}
              className={`flex-1 py-4 text-sm font-medium transition-colors ${inputMode === "text" ? "text-indigo-600 border-b-2 border-indigo-600 bg-indigo-50/50" : "text-slate-500 hover:text-slate-700 hover:bg-slate-50"}`}
            >
              <div className="flex items-center justify-center gap-2">
                <AlignLeft className="w-4 h-4" /> Paste Sequences
              </div>
            </button>
            <button
              type="button"
              onClick={() => setInputMode("file")}
              className={`flex-1 py-4 text-sm font-medium transition-colors ${inputMode === "file" ? "text-indigo-600 border-b-2 border-indigo-600 bg-indigo-50/50" : "text-slate-500 hover:text-slate-700 hover:bg-slate-50"}`}
            >
              <div className="flex items-center justify-center gap-2">
                <UploadCloud className="w-4 h-4" /> Upload FASTA Files
              </div>
            </button>
          </div>

          <div className="p-6">
            {inputMode === "text" ? (
              <textarea
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder=">Sequence_1&#10;ATGCGT...&#10;&#10;>Sequence_2&#10;ATGCGT..."
                className="w-full h-64 p-4 font-mono text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none resize-none placeholder:text-slate-300"
              />
            ) : (
              <div
                {...getRootProps()}
                className={`border-2 border-dashed rounded-xl p-12 transition-all duration-200 ease-in-out text-center cursor-pointer min-h-[16rem] flex flex-col items-center justify-center
                  ${isDragActive ? "border-indigo-500 bg-indigo-50" : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"}
                  ${files.length > 0 ? "bg-indigo-50/30 border-indigo-200" : ""}
                `}
              >
                <input {...getInputProps()} />

                <AnimatePresence mode="wait">
                  {files.length > 0 ? (
                    <motion.div
                      key="files-selected"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className="flex flex-col items-center gap-4 w-full"
                    >
                      <div className="flex flex-wrap justify-center gap-3">
                        {files.map((file, idx) => (
                          <div
                            key={`${file.name}-${idx}`}
                            className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-3 py-2 shadow-sm text-left max-w-[200px]"
                          >
                            <FileText className="h-4 w-4 text-indigo-500 shrink-0" />
                            <div className="flex-1 truncate">
                              <p className="text-sm font-medium text-slate-900 truncate">
                                {file.name}
                              </p>
                              <p className="text-[10px] text-slate-500">
                                {(file.size / 1024).toFixed(1)} KB
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={(e) => removeFile(idx, e)}
                              className="text-slate-400 hover:text-red-500 transition-colors p-1"
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                      <p className="text-xs text-indigo-600 font-medium mt-2">
                        Click or drag more files to add to batch
                      </p>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="no-file"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="flex flex-col items-center gap-3"
                    >
                      <div className="h-14 w-14 rounded-full bg-indigo-50 flex items-center justify-center text-indigo-600 mb-2">
                        <UploadCloud className="h-7 w-7" />
                      </div>
                      <div>
                        <p className="text-base font-medium text-slate-900">
                          Drag & drop your FASTA files here
                        </p>
                        <p className="text-sm text-slate-500 mt-1">
                          or click to browse from your computer
                        </p>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Configuration */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
            <h3 className="text-base font-semibold text-slate-900 mb-5 flex items-center gap-2">
              <Settings2 className="h-5 w-5 text-indigo-600" />
              Engine Strategy
            </h3>

            <div className="space-y-5">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Target Organism
                </label>
                <select
                  value={species}
                  onChange={(e) => setSpecies(e.target.value)}
                  className="w-full text-sm border-slate-200 rounded-xl shadow-sm focus:border-indigo-500 focus:ring-indigo-500 py-3 px-4 border outline-none bg-slate-50 transition-colors"
                >
                  <option value="human">Human</option>
                  <option value="mouse">Mouse</option>
                  <option value="rat">Rat</option>
                  <option value="rabbit">Rabbit</option>
                  <option value="rhesus_monkey">Rhesus Monkey</option>
                  <option value="alpaca">Alpaca</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Annotation Numbering Scheme
                </label>
                <select
                  value={scheme}
                  onChange={(e) => setScheme(e.target.value)}
                  className="w-full text-sm border-slate-200 rounded-xl shadow-sm focus:border-indigo-500 focus:ring-indigo-500 py-3 px-4 border outline-none bg-slate-50 transition-colors"
                >
                  <option value="kabat">Kabat</option>
                  <option value="imgt">IMGT</option>
                </select>
              </div>
            </div>
          </div>

          <div className="bg-indigo-900 rounded-2xl p-6 relative overflow-hidden flex flex-col justify-center text-white">
            <div className="relative z-10">
              <h3 className="text-lg font-bold mb-3 flex items-center gap-2">
                Goal: Complete Antibody Sequences
              </h3>
              <p className="text-indigo-200 text-sm leading-relaxed mb-4">
                This pipeline runs IgBLAST to identify variable domains, deduces
                missing CDR/FR regions, corrects frames, and extracts the full
                functional antibody sequence out of raw noisy reads.
              </p>
              <ul className="text-xs text-indigo-300 space-y-2">
                <li className="flex items-center gap-2">
                  ✓ Structural parsings
                </li>
                <li className="flex items-center gap-2">
                  ✓ CDR1, CDR2, CDR3 mapping
                </li>
                <li className="flex items-center gap-2">
                  ✓ Full-length reconstruction
                </li>
              </ul>
            </div>
            <div className="absolute -right-10 -bottom-10 opacity-10">
              <Settings2 className="w-48 h-48" />
            </div>
          </div>
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={(files.length === 0 && !inputText.trim()) || isSubmitting}
            className={`
              w-full flex items-center justify-center gap-2 px-8 py-4 rounded-xl text-base font-bold transition-all
              ${
                (files.length === 0 && !inputText.trim()) || isSubmitting
                  ? "bg-slate-100 text-slate-400 cursor-not-allowed"
                  : "bg-indigo-600 text-white hover:bg-indigo-700 hover:shadow-lg active:scale-[0.98]"
              }
            `}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                Processing Pipeline...
              </>
            ) : (
              <>
                <Play className="h-5 w-5" />
                Extract Antibody Sequences
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
