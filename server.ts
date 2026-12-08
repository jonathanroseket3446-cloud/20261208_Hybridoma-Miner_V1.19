import express from "express";
import path from "path";
import cors from "cors";
import multer from "multer";
import fs from "fs";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const archiver = require("archiver");
import { createServer as createViteServer } from "vite";

// --- 全局引擎路径配置 (Global Engine Configuration) ---
const ENGINE_CONFIG = {
  USE_REAL_ENGINE: process.env.USE_REAL_ENGINE === "true",
  IGBLAST_BIN_PATH: process.env.IGBLAST_BIN_PATH || "/home/zengx/Igblast/bin",
  IGBLAST_DB_PATH:
    process.env.IGBLAST_DB_PATH ||
    "/home/zengx/Igblast/share/igblast/database",
  IGDATA_PATH:
    process.env.IGDATA_PATH ||
    "/home/zengx/Igblast/share/igblast",
};
// --------------------------------------------------

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());

const uploadsDir = path.join(process.cwd(), "uploads");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir);
}

const upload = multer({ dest: "uploads/" });

const jobsFile = path.join(process.cwd(), "uploads", "jobs.json");
const jobs = new Map<string, any>();

function loadJobs() {
  if (fs.existsSync(jobsFile)) {
    try {
      const data = fs.readFileSync(jobsFile, "utf-8");
      const parsed = JSON.parse(data);
      for (const key of Object.keys(parsed)) {
        jobs.set(key, parsed[key]);
      }
    } catch (e) {
      console.error("Failed to load jobs", e);
    }
  }
}
loadJobs();

function saveJobs() {
  try {
    const obj = Object.fromEntries(jobs);
    fs.writeFileSync(jobsFile, JSON.stringify(obj, null, 2), "utf-8");
  } catch (e) {
    console.error("Failed to save jobs", e);
  }
}


const xlsx = require("xlsx");

function parseTsv(filePath: string) {
  if (!fs.existsSync(filePath)) return null;
  const content = fs.readFileSync(filePath, "utf-8");
  const lines = content.split(/\r?\n/).filter((line) => line.trim() !== "");
  if (lines.length < 2) return [];

  const headers = lines[0].split("\t");
  const items = [];
  for (let i = 1; i < lines.length; i++) {
    const values = lines[i].split("\t");
    const obj: any = {};
    headers.forEach((h, idx) => {
      obj[h.trim()] = values[idx] !== undefined ? values[idx].trim() : "";
    });
    items.push(obj);
  }
  return items;
}

// Generate realistic mock TSV data for demo
function generateSequence() {
  const chars = "ACDEFGHIKLMNPQRSTVWYY";
  let seq = "";
  for (let i = 0; i < 100; i++)
    seq += chars[Math.floor(Math.random() * chars.length)];
  return seq;
}

function createDummyTSV(filePath: string) {
  const headers = [
    "sequence_id",
    "locus",
    "stop_codon",
    "vj_in_frame",
    "v_frameshift",
    "productive",
    "rev_comp",
    "complete_vdj",
    "v_call",
    "d_call",
    "j_call",
    "Matched_Frame_Seq",
    "Validated_AA",
    "Cut_Sequence",
    "Abnumber_CDR3",
    "Translation_Frame",
    "QC_Status",
    "Clone_Count",
    "Final_sequence",
    "cdr3_aa",
  ];
  let content = headers.join("\t") + "\n";

  for (let i = 0; i < 150; i++) {
    const productive = i % 10 === 0 ? "F" : "T";
    const v_call = ["IGHV1-1*01", "IGHV2-2*02", "IGHV3-1*01"][i % 3];
    const d_call = ["IGHD1-1*01", "IGHD2-2*01"][i % 2];
    const j_call = ["IGHJ1*01", "IGHJ2*01", "IGHJ3*01"][i % 3];
    const cdr3_aa =
      "CAR" +
      generateSequence().substring(0, Math.floor(Math.random() * 8) + 8) +
      "W";
    const locus = ["IGH", "IGK", "IGL"][i % 3 === 0 ? 0 : 1];
    const qc =
      i % 15 === 0
        ? "Warning_Contains_Unknown_X"
        : i % 25 === 0
          ? "Fatal_No_CDR3"
          : "Pass";
    const count =
      i === 0 ? 120 : i === 1 ? 45 : Math.floor(Math.random() * 10) + 1;
    const seq =
      "EVQLVQSGGGLVQPGGSLRLSCAASGFTFSTYAMNWVRQAPGKGLEWVGRIRSKANSYATYYADSVKDRFTISRDDSKNTAYLQMNSLKTEDTAVYY" +
      cdr3_aa +
      "GQGTLVTVSS";

    const stop_codon = "T";
    const vj_in_frame = "T";
    const v_frameshift = "F";
    const rev_comp = "F";
    const complete_vdj = "T";
    const Matched_Frame_Seq = seq;
    const Validated_AA = seq;
    const Cut_Sequence = seq;
    const Abnumber_CDR3 = cdr3_aa;
    const Translation_Frame = "1";

    content += `Seq_${1000 + i}\t${locus}\t${stop_codon}\t${vj_in_frame}\t${v_frameshift}\t${productive}\t${rev_comp}\t${complete_vdj}\t${v_call}\t${d_call}\t${j_call}\t${Matched_Frame_Seq}\t${Validated_AA}\t${Cut_Sequence}\t${Abnumber_CDR3}\t${Translation_Frame}\t${qc}\t${count}\t${seq}\t${cdr3_aa}\n`;
  }
  fs.writeFileSync(filePath, content, "utf-8");
}

// API Routes
app.get("/api/health", (req, res) => res.json({ status: "ok" }));

app.get("/api/jobs", (req, res) => {
  const allJobs = Array.from(jobs.values()).map((j) => ({
    id: j.id,
    status: j.status,
    startTime: j.startTime,
    species: j.species,
    scheme: j.scheme,
    totalFound: j.results?.summary?.totalFound || 0,
  }));
  res.json(allJobs.sort((a, b) => b.startTime - a.startTime));
});

app.get("/api/jobs/export-all", (req, res) => {
  const allData = Array.from(jobs.values());
  res.setHeader("Content-Type", "application/json");
  res.setHeader(
    "Content-Disposition",
    'attachment; filename="hybridoma_miner_all_jobs.json"',
  );
  res.send(JSON.stringify(allData, null, 2));
});

app.delete("/api/jobs/all", (req, res) => {
  jobs.clear();
  saveJobs();
  // Also clean up uploads
  fs.readdirSync(uploadsDir).forEach((file) => {
    if (file !== ".gitkeep") fs.rmSync(path.join(uploadsDir, file), { recursive: true, force: true });
  });
  res.json({ success: true });
});

app.delete("/api/jobs/:id", (req, res) => {
  const job = jobs.get(req.params.id);
  if (job) {
    if (job.files) {
      job.files.forEach((f: string) => {
        if (fs.existsSync(f)) fs.rmSync(f, { recursive: true, force: true });
      });
    }
    if (job.resultFolder && fs.existsSync(job.resultFolder)) {
      fs.rmSync(job.resultFolder, { recursive: true, force: true });
    }
    const inputDir = path.join(uploadsDir, `${job.id}_seqs`);
    if (fs.existsSync(inputDir)) {
      fs.rmSync(inputDir, { recursive: true, force: true });
    }
    jobs.delete(req.params.id);
    saveJobs();
  }
  res.json({ success: true });
});

app.post("/api/jobs", upload.array("sequenceFiles"), (req, res) => {
  try {
    const { species, scheme } = req.body;
    const files = (req.files || []) as Express.Multer.File[];
    const jobId = Date.now().toString();

    jobs.set(jobId, {
      id: jobId,
      status: "running",
      message: "Initializing HybridomaMiner pipeline...",
      progress: 0,
      startTime: Date.now(),
      species: species || "mouse",
      scheme: scheme || "kabat",
      logs: [
        {
          time: Date.now(),
          message: `Received ${files?.length || 0} file(s) for analysis.`,
          level: "info",
        },
      ],
      results: null,
      files: files.map((f) => f.path), // tracking uploaded files
    });
    saveJobs();

    if (ENGINE_CONFIG.USE_REAL_ENGINE && files.length > 0) {
      const { spawn } = require("child_process");
      // Move uploaded files into an input directory for the python script
      const inputDir = path.join(uploadsDir, `${jobId}_seqs`);
      fs.mkdirSync(inputDir, { recursive: true });
      
      // Move all uploaded files to the inputDir so python pipeline can discover them
      const job = jobs.get(jobId);
      files.forEach((file, index) => {
        const targetFile = file.path;
        let ext = path.extname(file.originalname);
        if (!ext || ![".fasta", ".fa", ".seq", ".txt"].includes(ext.toLowerCase())) {
          ext = ".fa";
        }
        const baseName = path.basename(file.originalname, path.extname(file.originalname));
        const newName = file.originalname ? `${baseName}${ext}` : `sequence_${index}${ext}`;
        const destFile = path.join(inputDir, newName);
        
        fs.renameSync(targetFile, destFile);
        // Update job files tracking to point to the new location
        if (job) {
          const fileIndex = job.files.indexOf(targetFile);
          if (fileIndex !== -1) {
            job.files[fileIndex] = destFile;
          }
        }
      });

      updateJobStatus(jobId, "[SYSTEM] 启动 Python 主控分析管线...", 10, "info");

      const pythonProcess = spawn(
        "python3",
        [
          path.join(process.cwd(), "pipeline", "main_pipeline.py"),
          "-s",
          species,
          "-d",
          scheme,
          "-i",
          inputDir,
          "-t",
          "4"
        ],
        { 
          env: { 
             ...process.env, 
             IGDATA: ENGINE_CONFIG.IGDATA_PATH,
             IGDATA_PATH: ENGINE_CONFIG.IGDATA_PATH,
             IGBLAST_DB_PATH: ENGINE_CONFIG.IGBLAST_DB_PATH,
             IGBLAST_BIN_PATH: ENGINE_CONFIG.IGBLAST_BIN_PATH
          }, 
          cwd: uploadsDir 
        }
      );

      pythonProcess.stdout.on("data", (data: Buffer) => {
        const lines = data.toString().split(/\r?\n/).filter(l => l.trim() !== '');
        lines.forEach(line => updateJobStatus(jobId, line, 50, "info"));
      });
      pythonProcess.stderr.on("data", (data: Buffer) => {
        const lines = data.toString().split(/\r?\n/).filter(l => l.trim() !== '');
        lines.forEach(line => updateJobStatus(jobId, `[SYS] ${line}`, -1, "info"));
      });

      pythonProcess.on("close", (code: number) => {
        if (code === 0) {
          updateJobStatus(
            jobId,
            "[SYSTEM] Python 核心解析完成! 正在提取结果...",
            85,
            "info",
          );
          
          // Find the most recently generated Result directory
          const dirs = fs.readdirSync(uploadsDir);
          
          let newestResultDir: string | null = null;
          let newestTime = 0;
          
          dirs.filter(d => d.startsWith(`Results_${species}_${scheme}_`)).forEach((dirName) => {
            const stats = fs.statSync(path.join(uploadsDir, dirName));
            if (stats.isDirectory() && stats.mtimeMs > newestTime) {
              newestTime = stats.mtimeMs;
              newestResultDir = dirName;
            }
          });
          
          const resultDir = newestResultDir;
          if (resultDir) {
             const job = jobs.get(jobId);
             if (job) {
               job.resultFolder = path.join(uploadsDir, resultDir); // Save this for download and format3 endpoints
               job.displayId = resultDir;
               saveJobs();
             }
             const finalXlsx = path.join(uploadsDir, resultDir, "05_Final_Report", "Final_Report.xlsx");
             setTimeout(() => {
               if (fs.existsSync(finalXlsx)) {
                 completeJobXlsx(jobId, finalXlsx);
               } else {
                 updateJobStatus(jobId, "[ERROR] 提取结果失败：未找到 Final_Report.xlsx", 100, "error");
               }
             }, 1000);
          } else {
             updateJobStatus(jobId, "[ERROR] 找不到管线生成的结果目录。", 100, "error");
          }
        } else {
          updateJobStatus(
            jobId,
            "[ERROR] Pipeline 异常退出。请检查日志与数据。",
            100,
            "error",
          );
        }
      });
    } else {
      // ==== 演示沙盒 (Mock Mode) ====
      setTimeout(
        () => updateJobStatus(jobId, "[模块 1] 启动数据过滤...", 10),
        500,
      );
      setTimeout(
        () => updateJobStatus(jobId, "[模块 2] IgBLAST 引擎解析...", 40),
        1000,
      );
      setTimeout(
        () => updateJobStatus(jobId, "[模块 3] 数据整合缝合...", 80),
        1500,
      );
      setTimeout(() => {
        const dummyTsvPath = path.join(
          uploadsDir,
          `${jobId}_07_total_sequence_${species}_${scheme}_fmt3.tsv`,
        );
        createDummyTSV(dummyTsvPath);
        completeJob(jobId, dummyTsvPath);
      }, 2000);
    }

    res.json({ jobId });
  } catch (err) {
    console.error("Job POST error:", err);
    res.status(500).json({ error: "Internal Server Error during job initialization" });
  }
});

app.get("/api/jobs/:id", (req, res) => {
  const job = jobs.get(req.params.id);
  if (!job) return res.status(404).json({ error: "Job not found" });
  res.json(job);
});

app.get("/api/jobs/:id/download", (req, res) => {
  try {
    const job = jobs.get(req.params.id);
    if (!job) return res.status(404).json({ error: "Job not found" });

    let zipPath = job.zipPath;

    // Fallback if not saved in job.zipPath
    if (!zipPath && job.displayId) {
      zipPath = path.join(process.cwd(), "uploads", `Result_${job.id}.zip`);
    }

    if (zipPath && fs.existsSync(zipPath)) {
      res.download(zipPath, `HybridomaMiner_Results_${job.id}.zip`);
    } else {
      res.status(404).json({ error: "Zip archive not found. Pipeline may not have finished or archived the results yet." });
    }
  } catch (err) {
    console.error("Download endpoint error:", err);
    if (!res.headersSent) res.status(500).send("Internal Server Error");
  }
});

app.get("/api/annotate", (req, res) => {
  const sequence = req.query.sequence as string;
  const scheme = (req.query.scheme as string) || "imgt";
  if (!sequence) return res.status(400).send({ error: "No sequence provided" });

  const { spawn } = require("child_process");
  const pyProcess = spawn("python3", [
    path.join(process.cwd(), "pipeline", "annotate_single.py"),
    sequence,
    scheme
  ]);

  let dataOut = "";
  pyProcess.stdout.on("data", (chunk: Buffer) => dataOut += chunk.toString());
  pyProcess.on("close", () => {
    try {
      const parsed = JSON.parse(dataOut);
      res.json(parsed);
    } catch(e) {
      res.status(500).json({ error: "Failed to parse annotation" });
    }
  });
});

app.get("/api/jobs/:jobId/sequences/:seqId/alignment", (req, res) => {
  const job = jobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ error: "Job not found" });

  const seqId = req.params.seqId;
  const seqRecord = job.results?.sequences.find(s => s.sequence_id === seqId);
  const sequenceToAlign = seqRecord?.sequence_alignment;

  if (sequenceToAlign && sequenceToAlign.length > 5 && process.env.NODE_ENV !== "test") {
     const { spawn } = require("child_process");
     const pyProcess = spawn("python3", [
       path.join(process.cwd(), "pipeline", "run_single_igblast.py"),
       job.species || "mouse",
       job.scheme || "imgt",
       sequenceToAlign
     ], { env: { ...process.env, IGDATA: ENGINE_CONFIG.IGDATA_PATH, IGDATA_PATH: ENGINE_CONFIG.IGDATA_PATH, IGBLAST_DB_PATH: ENGINE_CONFIG.IGBLAST_DB_PATH, IGBLAST_BIN_PATH: ENGINE_CONFIG.IGBLAST_BIN_PATH }});

     let dataOut = "";
     pyProcess.stdout.on("data", (chunk: Buffer) => dataOut += chunk.toString());
     pyProcess.on("close", () => {
         res.send({ alignment: dataOut });
     });
     return;
  }

  // Try to read from real python pipeline output fallback
  if (job.resultFolder && fs.existsSync(job.resultFolder)) {
     const igbDir = path.join(job.resultFolder, "02_IgBLAST_Hit");
     if (fs.existsSync(igbDir)) {
        const files = fs.readdirSync(igbDir);
        const fmt3File = files.find(f => f.endsWith("_fmt3.txt"));
        if (fmt3File) {
           const fullText = fs.readFileSync(path.join(igbDir, fmt3File), "utf-8");
           const blocks = fullText.split("Query= ");
           for (const block of blocks) {
             if (block.startsWith(seqId)) {
               return res.send({ alignment: "Query= " + block });
             }
           }
        }
     }
  }

  // Try to read from basic mock igblast output file if exists
  const igblastOutPath = path.join(uploadsDir, `${job.id}_03_igblast_out.txt`);
  if (fs.existsSync(igblastOutPath)) {
    const fullText = fs.readFileSync(igblastOutPath, "utf-8");
    // Simple extraction of the specific query block
    const blocks = fullText.split("Query= ");
    for (const block of blocks) {
      if (block.startsWith(seqId)) {
        return res.send({ alignment: "Query= " + block });
      }
    }
  }

  // Fallback complete mock
  const mockIgblastOut = `Query= ${seqId}

Length=350

                                                                     Score     E
Sequences producing significant alignments:                          (Bits)  Value

IGHV3-23*01                                                           270     4e-74
IGHV3-23D*01                                                          270     4e-74
IGHV3-01*01                                                           253     6e-69
IGHD3-10*01                                                           18.9    0.001
IGHD3-22*01                                                           13.4    0.052
IGHJ4*02                                                              81.4    1e-19
IGHJ4*01                                                              79.5    5e-19

Domain classification requested: kabat
  
Note that your query represents the minus strand of a V gene and has been converted to the plus strand.
  
V-(D)-J rearrangement summary for query sequence
IGHV3-23*01	IGHD3-10*01	IGHJ4*02	VH	Yes	In-frame	No	-	Yes

V-(D)-J junction details based on top germline gene matches
V region          	D region          	J region          	N region          
TGTGCGAGA         	GTGGCTACG         	ACTACTTTGACTAC    	CCGG              

Sub-region sequence details (nucleotide sequence, translation, start, end)
FR1	GAGGTGCAGCTGTTGGAGTCTGGGGGAGGCTTGGTACAGCCTGGGGGGTCCCTGAGACTCTCCTGTGCAGCCTCT	EVQLLESGGGLVQPGGSLRLSCAAS	1	75
CDR1	GGATTCACCTTTAGCAGCTAT	GFTFSSY	76	96
FR2	GCCATGAGCTGGGTCCGCCAGGCTCCAGGGAAGGGGCTGGAGTGGGTC	AMSWVRQAPGKGLEWV	97	144
CDR2	TCAGCTATTAGTGGTAGTGGT	SAISGSG	145	165
FR3	GGTAGCACATACTACGCAGACTCCGTGAAGGGCCGGTTCACCATCTCCAGAGACAATTCCAAGAACACGCTGTATCTGCAAATGAACAGCCTGAGAGCCGAGGACACGGCCGTATATTACTGTGCGAGA	GSTYYADSVKGRFTISRDNSKNTLYLQMNSLRAEDTAVYYCAR	166	294
CDR3	TGTGCGAGACCGGGTGGCTACGACTACTTTGACTAC	CARPGGYDYFDY	295	330
FR4	TGGGGCCAGGGAACCCTGGTCACCGTCTCCTCAG	WGQGTLVTVSS	331	364

Alignment summary between query and top germline V gene hit
FR1	1	75	75	75	0	0	100.0
CDR1	76	96	21	21	0	0	100.0
FR2	97	144	48	46	2	0	95.8
CDR2	145	165	21	20	1	0	95.2
FR3	166	294	129	129	0	0	100.0
Total	N/A	N/A	294	291	3	0	99.0

Alignments
<------------------------------------FR1------------------------------------><---CDR1---><
  E  V  Q  L  L  E  S  G  G  G  L  V  Q  P  G  G  S  L  R  L  S  C  A  A  S  G  F  T  F  
GAGGTGCAGCTGTTGGAGTCTGGGGGAGGCTTGGTACAGCCTGGGGGGTCCCTGAGACTCTCCTGTGCAGCCTCTGGATTCACCTTTAGC
..........................................................................................

----------------------FR2-----------------------><-------CDR2------><---------------------
 S  Y  A  M  S  W  V  R  Q  A  P  G  K  G  L  E  W  V  S  A  I  S  G  S  G  G  S  T  Y  Y  
AGCTATGCCATGAGCTGGGTCCGCCAGGCTCCAGGGAAGGGGCTGGAGTGGGTCTCAGCTATTAGTGGTAGTGGTGGTAGCACATACTAC
......A.........................................................G.........................

---------------FR3----------------------------------------------------------------------->
 A  D  S  V  K  G  R  F  T  I  S  R  D  N  S  K  N  T  L  Y  L  Q  M  N  S  L  R  A  E  
GCAGACTCCGTGAAGGGCCGGTTCACCATCTCCAGAGACAATTCCAAGAACACGCTGTATCTGCAAATGAACAGCCTGAGAGCCGAGGAC
.....................................................................G....................

<-------CDR3-------><------------FR4------------->
 D  T  A  V  Y  Y  C  A  R  P  G  G  Y  D  Y  F  D  Y  W  G  Q  G  T  L  V  T  V  S  S
ACGGCCGTATATTACTGTGCGAGACCGGGTGGCTACGACTACTTTGACTACTGGGGCCAGGGAACCCTGGTCACCGTCTCCTCAG
.....................................................................................
`;

  res.send({ alignment: mockIgblastOut });
});

app.put("/api/jobs/:jobId/sequences/:seqId", (req, res) => {
  const job = jobs.get(req.params.jobId);
  if (!job || !job.results)
    return res.status(404).json({ error: "Job or results not found" });

  const seqIndex = job.results.sequences.findIndex(
    (s: any) => s.sequence_id === req.params.seqId,
  );
  if (seqIndex === -1)
    return res.status(404).json({ error: "Sequence not found" });

    job.results.sequences[seqIndex] = {
      ...job.results.sequences[seqIndex],
      ...req.body,
    };
    saveJobs();

    // Optional: write back to TSV to persist edit
  const tsvPath = path.join(
    uploadsDir,
    `${job.id}_07_total_sequence_${job.species}_${job.scheme}_fmt3.tsv`,
  );
  if (fs.existsSync(tsvPath)) {
    const sequences = job.results.sequences;
    if (sequences.length > 0) {
      const headers = Object.keys(sequences[0]);
      const content =
        headers.join("\t") +
        "\n" +
        sequences
          .map((s: any) => headers.map((h) => s[h]).join("\t"))
          .join("\n");
      fs.writeFileSync(tsvPath, content, "utf-8");
    }
  }

  res.json({ success: true, sequence: job.results.sequences[seqIndex] });
});

function updateJobStatus(
  jobId: string,
  message: string,
  progress: number,
  level: "info" | "warn" | "error" = "info",
) {
  const job = jobs.get(jobId);
  if (job) {
    job.message = message;
    job.progress = progress;
    job.logs.push({ time: Date.now(), message, level });
    saveJobs();
  }
}

function completeJob(jobId: string, tsvPath: string) {
  const job = jobs.get(jobId);
  if (!job) return;

  job.status = "completed";
  job.progress = 100;
  job.message = "Success! Pipeline finished.";
  job.logs.push({
    time: Date.now(),
    message:
      "================================================================================",
    level: "info",
  });
  job.logs.push({
    time: Date.now(),
    message:
      "    [主控任务圆满卸载] 解析圆满闭关交付！所有的表格细节已打磨入库！",
    level: "info",
  });
  job.logs.push({
    time: Date.now(),
    message:
      "================================================================================",
    level: "info",
  });

  // Read TSV data generated by pipeline
  const parsedSequences = parseTsv(tsvPath) || [];

  if (parsedSequences.length > 0) {
    job.results = {
      summary: {
        totalFound: parsedSequences.length,
        validAminoAcids: parsedSequences.filter((s) => s.productive === "T")
          .length,
        dereplicated: new Set(parsedSequences.map((s) => s.cdr3_aa)).size,
        dedupStats: [], // Calculated by frontend now
      },
      sequences: parsedSequences,
    };
  } else {
    // If exact file not found, fail or mock again.
    job.status = "error";
    job.message = "Pipeline finished but TSV result file was not found.";
  }
  saveJobs();
}

function completeJobXlsx(jobId: string, xlsxPath: string) {
  const job = jobs.get(jobId);
  if (!job) return;

  job.status = "completed";
  job.progress = 100;
  job.message = "Success! Pipeline finished.";
  job.logs.push({
    time: Date.now(),
    message: "================================================================================",
    level: "info",
  });
  job.logs.push({
    time: Date.now(),
    message: "    [主控任务圆满卸载] 解析圆满闭关交付！所有的表格细节已打磨入库！",
    level: "info",
  });
  job.logs.push({
    time: Date.now(),
    message: "================================================================================",
    level: "info",
  });

  try {
    const workbook = xlsx.readFile(xlsxPath);
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const data = xlsx.utils.sheet_to_json(sheet);
    
    // Map data to the expected keys
    const parsedSequences = data.map((row: any) => ({
      sequence_id: row["sequence_id"] || "",
      locus: row["locus"] || "",
      productive: row["productive"] || "",
      rev_comp: row["rev_comp"] || "",
      complete_vdj: row["complete_vdj"] || "",
      v_call: row["v_call"] || "",
      d_call: row["d_call"] || "",
      j_call: row["j_call"] || "",
      sequence_alignment: row["sequence_alignment"] || "",
      Matched_Frame_Seq: row["Matched_Frame_Seq"] || "",
      Validated_AA: row["Validated_AA"] || "",
      Final_Sequence: row["Final_Sequence"] || row["Cut_Sequence"] || "",
      Abnumber_CDR3: row["Abnumber_CDR3"] || "",
      Translation_Frame: row["Translation_Frame"] || "",
      QC_Status: row["QC_Status"] || ""
    }));

    let derepCount = new Set(parsedSequences.map((s: any) => s.Final_Sequence || s.Abnumber_CDR3)).size;
    const dedupXlsxPath = path.join(path.dirname(xlsxPath), "Final_Deduplicated_Summary.xlsx");
    if (fs.existsSync(dedupXlsxPath)) {
      try {
        const dedupWorkbook = xlsx.readFile(dedupXlsxPath);
        const dedupSheet = dedupWorkbook.Sheets[dedupWorkbook.SheetNames[0]];
        const dedupData = xlsx.utils.sheet_to_json(dedupSheet);
        derepCount = dedupData.length;
      } catch (err) {
        console.error("Failed to parse Final_Deduplicated_Summary.xlsx", err);
      }
    }
    
    let pairedAntibodies: any[] = [];
    const pairedXlsxPath = path.join(path.dirname(xlsxPath), "..", "07_Summary_Report", "Final_antibody.xlsx");
    if (fs.existsSync(pairedXlsxPath)) {
      try {
        const pairedWorkbook = xlsx.readFile(pairedXlsxPath);
        if (pairedWorkbook.SheetNames.length > 2) {
          const pairedSheet = pairedWorkbook.Sheets[pairedWorkbook.SheetNames[2]]; // Sheet3
          pairedAntibodies = xlsx.utils.sheet_to_json(pairedSheet);
        } else if (pairedWorkbook.SheetNames.length > 1) { // fallback
          const pairedSheet = pairedWorkbook.Sheets[pairedWorkbook.SheetNames[1]]; // Sheet2
          pairedAntibodies = xlsx.utils.sheet_to_json(pairedSheet);
        }
      } catch (err) {
        console.error("Failed to parse Final_antibody.xlsx", err);
      }
    }

    job.results = {
      summary: {
        totalFound: parsedSequences.length,
        validAminoAcids: parsedSequences.filter((s: any) => s.productive === "T").length,
        dereplicated: derepCount,
        dedupStats: [],
      },
      sequences: parsedSequences,
      pairedAntibodies: pairedAntibodies,
    };
    saveJobs();

    // Directly compress output directory
    if (job.resultFolder) {
      const zipPath = path.join(job.resultFolder, "..", `Result_${job.id}.zip`);
      const output = fs.createWriteStream(zipPath);
      const archive = archiver("zip", { zlib: { level: 9 } });

      output.on('close', function() {
        console.log(`Job ${job.id} zipping complete: ${archive.pointer()} total bytes`);
        job.zipPath = zipPath;
        saveJobs();
      });

      archive.on('error', function(err: any) {
        console.error("Zipping failed:", err);
      });

      archive.pipe(output);
      archive.directory(job.resultFolder, path.basename(job.resultFolder));
      archive.finalize();
    }
  } catch(e) {
    console.error("Failed to parse xlsx", e);
    job.status = "error";
    job.message = "Pipeline finished but Final_Report.xlsx was not found or failed to parse.";
    saveJobs();
  }
}

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => res.sendFile(path.join(distPath, "index.html")));
  }
  app.listen(PORT, "0.0.0.0", () =>
    console.log(`Server running on http://0.0.0.0:${PORT}`),
  );
}

startServer();
