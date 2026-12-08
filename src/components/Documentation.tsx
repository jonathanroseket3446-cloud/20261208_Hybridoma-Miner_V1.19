import React, { useState } from "react";
import { Info, Settings2, ShieldCheck, AlignLeft, BarChart3, UploadCloud, Dna, FileOutput, Layers, Globe } from "lucide-react";

export default function Documentation() {
  const [lang, setLang] = useState<"en" | "zh">("zh");

  const t = {
    title: lang === "en" ? "Hybridoma Miner Engine Documentation" : "Hybridoma Miner 引擎文档",
    subtitle: lang === "en" 
      ? "Comprehensive guide on core pipeline behaviors, sequencing data processing, schema documentation, and Sequence Quality Control (QC) specifications."
      : "关于核心管线行为、测序数据处理、结构域注释及序列质量控制 (QC) 规范的全面指南。",
    
    sections: {
      input: {
        title: lang === "en" ? "1. Data Input & Preprocessing" : "1. 数据输入与预处理",
        desc: lang === "en" 
          ? "The engine robustly handles both raw sequence text and structured file formats, performing rigorous validation and extraction:"
          : "引擎能稳健处理原始序列文本和结构化文件格式，并执行严格的验证与提取：",
        items: [
          {
            name: lang === "en" ? "FASTA Integration" : "FASTA 集成",
            desc: lang === "en" 
              ? "Valid .fasta / .fa parsing. Automatically groups multi-line nucleotide inputs and maps sequence descriptions to definitive Clone IDs."
              : "支持有效的 .fasta / .fa 解析。自动对多核苷酸序列输入进行分组，并将序列描述映射到明确的克隆 ID。"
          },
          {
            name: lang === "en" ? "Batch Extractions" : "批量提取",
            desc: lang === "en"
              ? "Supports dropping folders and recursive file walking in .zip archives. Uses file naming to infer Clone IDs when raw sequences lack headers."
              : "支持拖拽文件夹以及在 .zip 归档文件内递归遍历。当原始序列缺乏头部文件信息时，通过文件名推断克隆 ID。"
          },
          {
            name: lang === "en" ? "Raw Cleanup Engine" : "原始数据清理引擎",
            desc: lang === "en"
              ? "Extracted strings proceed through a powerful sanitization filter stripping trailing blank lines, carriage returns, and invalid nucleobases. A high non-DNA (ATCGN) character ratio will trigger an automatic sequence rejection."
              : "提取的字符串将通过强大的清理流，去除非 DNA (ATCGN) 字符、回车和空行。如果非DNA字符比例过高，将触发自动序列拒绝。"
          }
        ]
      },
      schemes: {
        title: lang === "en" ? "2. Supported Target Organisms & Schemes" : "2. 支持的靶向物种与编号方案",
        desc: lang === "en"
          ? "The pipeline rigorously maps antibody domains against validated species germline directories. Allowed species include: Human, Mouse, Rat, Rabbit, Rhesus Monkey, and Alpaca."
          : "该流程严格将抗体结构域映射到经过验证的物种胚系目录上。支持的物种包括：人类 (Human)、小鼠 (Mouse)、大鼠 (Rat)、兔 (Rabbit)、恒河猴 (Rhesus Monkey) 和 羊驼 (Alpaca)。",
        kabat: {
          name: lang === "en" ? "Kabat Numbering" : "Kabat 编号",
          desc: lang === "en"
            ? "The industry standard. Optimal for structural alignment of variable loops. CDRs defined by highly conserved structural anchor residues."
            : "行业标准。非常适合可变区环的结构比对。CDR由高度保守的结构锚点残基定义。"
        },
        imgt: {
          name: lang === "en" ? "IMGT Numbering" : "IMGT 编号",
          desc: lang === "en"
            ? "Strict length uniform numbering. Normalizes variable region gap placements, heavily used in modern database alignments."
            : "严格的长度统一编号。标准化可变区缺口的位点，广泛用于现代数据库比对。"
        }
      },
      reconstruction: {
        title: lang === "en" ? "3. Reconstruction Framework & Structural Annotation" : "3. 重构框架与结构注释",
        desc: lang === "en"
          ? "Hybridoma Miner automatically segments the raw nucleotide input or protein sequences into well-defined domains (FWR1, CDR1, FWR2, CDR2, FWR3, CDR3, FWR4) through internal heuristics aligned with IgBLAST coordinates."
          : "Hybridoma Miner 通过与 IgBLAST 结果对齐的内部启发式算法，自动将原始核苷酸输入或蛋白质序列划分为明确定义的全长抗体结构域 (FWR1 - FWR4)。",
        items: [
          {
            name: lang === "en" ? "Alignment Inference" : "比对推断",
            desc: lang === "en"
              ? "Automates selection of the core V-(D)-J alignments via IgBLAST. Generates continuous and disjoint query-to-subject mappings."
              : "通过 IgBLAST 自动选择核心 V-(D)-J 比对。生成连续和分布的 query-to-subject 映射。"
          },
          {
            name: lang === "en" ? "Reverse Complementation" : "反向互补",
            desc: lang === "en"
              ? "Resolves native sense polarity. Automatically inverts the orientation (`rev_comp = T`) if the variable region maps to the complementary minus strand."
              : "处理天然正义链极性。如果可变区序列映射到互补的负链，则自动反转方向。"
          },
          {
            name: lang === "en" ? "Reading Frame Translation" : "阅读框翻译",
            desc: lang === "en"
              ? "Calculates offset coordinates (+1, +2, +3) to project open reading frames without persistent premature stop codons."
              : "计算偏移坐标（+1, +2, +3）以生成不具有持续性过早终止密码子的开放阅读框序列。"
          },
          {
            name: lang === "en" ? "Domain Highlighting" : "结构域识别",
            desc: lang === "en"
              ? "Evaluates the Extracted sequence arrays targeting specifically the Cut_Sequence metric against the parsed Abnumber_CDR3 (or cdr3_aa) loop to isolate sub-domains."
              : "评估提取后的核心序列，通过解析 Abnumber_CDR3（或 cdr3_aa）环状结构来分离切割出不同的亚结构域。"
          }
        ]
      },
      qc: {
        title: lang === "en" ? "4. Sequence Quality Control (QC_Status)" : "4. 序列质量控制 (QC 状态标志)",
        tableHeaders: lang === "en"
          ? ["Status Class", "Definition", "Biological Implication"]
          : ["状态标签区段", "标志定义", "生物学意义 / 处理结果"],
        rows: [
          {
            class: "Pass", color: "emerald",
            name: "Pass_Perfect",
            desc: lang === "en" ? "Sequence parsed successfully, sufficient length, CDR3 present, no stop codons, no missing FR regions." : "完美序列。成功解析，长度充足，包含完整的 CDR3，无终止密码子与缺失的 FR 区段。"
          },
          {
            class: "Pass", color: "emerald",
            name: "Pass_Repaired_Stop_Codon_In_FR(1/2/3/4)",
            desc: lang === "en" ? "Stop codons in FR regions were successfully repaired." : "判定具有生物学活性的修复序列。FR 骨架区段发现错误并成功执行了终止密码子的智能修复。"
          },
          {
            class: "Pass", color: "emerald",
            name: "Pass_Infilled_FR(1/4)",
            desc: lang === "en" ? "Terminal FR sequence was truncated but successfully grafted/infilled using dynamic BLAST matching or consensus dictionaries." : "判定具有生物学活性的端部缺失序列。端部 FR 虽然截断缺失，但已通过动态 BLAST 图谱或共识图谱进行物理嫁接与补足。"
          },
          {
            class: "Warning", color: "amber",
            name: "Warning_Contains_Unknown_X",
            desc: lang === "en" ? "Sequence contains 'X' (unknown amino acids) from reading frame translation or masking." : "低危隐患序列。翻译序列框架中包含无法确证的未知氨基酸残基 'X'。"
          },
          {
            class: "Warning", color: "amber",
            name: "Warning_Masked_Unresolved_X_In_FR(1/2/3/4)",
            desc: lang === "en" ? "Stop codons in FR regions were masked as 'X', but couldn't be repaired perfectly, leaving 'X'." : "未能完全修复骨架序列。FR 骨架区段发生致命的异常突变（终止或错义），引擎在掩盖修复后残留未能物理还原的 'X' 占位符。"
          },
          {
            class: "Fatal", color: "red",
            name: "Fatal_Translation_Failed",
            desc: lang === "en" ? "Nucleotide sequence translation failed or not found." : "严重错误：完全无法从靶标核酸中抓取到可行阅读框或翻译抗体残基失败。"
          },
          {
            class: "Fatal", color: "red",
            name: "Fatal_HMM_Parse_Failed",
            desc: lang === "en" ? "Abnumber HMM model couldn't parse the sequence." : "严重错误：抗体序列特征不吻合隐马尔可夫模型的基础拓扑范式，放弃探勘。"
          },
          {
            class: "Fatal", color: "red",
            name: "Fatal_Missing_CDR3",
            desc: lang === "en" ? "The crucial CDR3 sequence cannot be identified." : "致命缺陷：整条序列丢失了抗体最核心的可变区 CDR3 序列特征，序列无生化价值。"
          },
          {
            class: "Fatal", color: "red",
            name: "Fatal_Truncated_Length",
            desc: lang === "en" ? "Parsed sequence has fewer than 80 amino acids." : "致命缺陷：成功抽取到的 V 结构域不足 80 个物理氨基酸，严重短缺截断而彻底失去空间构象潜力。"
          },
          {
            class: "Fatal", color: "red",
            name: "Fatal_Infilled_FR4",
            desc: lang === "en" ? "FR4 sequence is severely truncated and cannot be safely dynamically repaired." : "由于 FR4 序列缺失或遭到结构性严重破坏，引起序列端部完整性崩溃，无法被引擎信任与安全修复。"
          },
          {
            class: "Fatal", color: "red",
            name: "Fatal_Stop_Codon_In_CDR(1/2/3)",
            desc: lang === "en" ? "Translated sequence contains direct stop codons within highly variable CDR regions." : "由于抗体最关键的高变靶向区域 (CDR) 内部遭遇终止断裂，靶向锚点功能永久丢失，不可挽回。"
          }
        ]
      },
      dedup: {
        title: lang === "en" ? "5. Deduplication & Heavy-Light Chain Pairing" : "5. 序列特征去重与重轻链配对",
        desc: lang === "en"
          ? "Following individual component extractions, the pipeline attempts functional unit assembly:"
          : "在独立提取所有单链特征之后，算法对全局数据进行特征性聚类与配对应答：",
        items: [
          {
            name: lang === "en" ? "Prefix Matching" : "单克隆同源匹配 (Prefix Matching)",
            desc: lang === "en"
              ? "Pairs Heavy (VH) and Light (VL) chains originating from identical clonal isolates. Scans sequence_id prefixes."
              : "依托序列溯源标记前缀进行同源捆绑对齐，配对源自同一单克隆分离株的重链 (VH) 和轻链 (VL)。"
          },
          {
            name: lang === "en" ? "Chain Deduplication" : "链级频次去重与聚选策略 (Chain Deduplication)",
            desc: lang === "en"
              ? "Reduces sequence redundancy by grouping identical continuous viable amino acid chains (Final_sequence). Ranks the deduplicated pool recursively by expression/duplicate count (Duplicate_Count)."
              : "采用最终确认可物理输出生产的氨基酸截段 (Final_sequence) 进行系统降维去重归类。按照聚合频次进行递归优选 (Duplicate_Count) 抽取丰度最高的代表性克隆特征。"
          },
          {
            name: lang === "en" ? "Filtration" : "清洗过滤策略 (Filtration)",
            desc: lang === "en"
              ? "Clean-sheets output matrices by explicitly purging missing/orphaned pairing components (e.g. discarding clones presenting a VH but completely void of VL chains)."
              : "通过双链矩阵检测彻底封锁不完整的特征聚类（如存在 VH 链却完全空白缺失 VL 链的无义克隆组分），生成干干净净的成药池配对矩阵。"
          }
        ]
      },
      metrics: {
        title: lang === "en" ? "6. Table Matrix Metrics Overview" : "6. 数据核心指标矩阵概览",
        items: [
          {
            name: lang === "en" ? "Matched Frame Seq" : "对齐阅读框核酸序列 (Matched Frame Seq)",
            desc: lang === "en" 
              ? "The correctly extracted DNA alignment, reversed / complemented and re-framed to the start codon (or first complete frame)."
              : "经过空间极性翻转校正（反向互补）与三位移码补偿的标准化核酸特征框（用于回写生物实验合成基带）。"
          },
          {
            name: lang === "en" ? "Validated AA" : "推导全长氨基酸长链 (Validated AA)",
            desc: lang === "en"
              ? "Direct un-truncated translation of the Matched Frame nucleotide domain."
              : "对已框定的读取序列直接执行密码子解析的理论氨基酸全长链体。"
          },
          {
            name: lang === "en" ? "Cut Sequence / Final Sequence" : "工程核心序列标尺 (Cut / Final Sequence)",
            desc: lang === "en"
              ? "The structurally cropped productive contiguous variable block ready for protein manufacturing (FWR1 start to FWR4 end)."
              : "经高分辨率隐马尔可夫模型严格框选截断（FWR1起点精准定格至FWR4终点）的核心有效抗原结合域多肽序列，也是进入湿实验抗体合成车间的唯一生产指导序列标尺。"
          },
          {
            name: lang === "en" ? "Productive" : "分子活性预测标记 (Productive)",
            desc: lang === "en"
              ? "Flag marker representing intact open reading frames bounded by appropriate V-(D)-J genetic homology without early truncation."
              : "标志抗体序列是否保留连贯、完整且符合 V-(D)-J 库基因结构约束拓扑的评估断言矩阵。"
          }
        ]
      },
      export: {
        title: lang === "en" ? "7. Output Reporting & Archiving" : "7. 输出图谱与最终档案",
        desc: lang === "en"
          ? "Upon completion, the engine compresses native files into an accessible ZIP download. This output features:"
          : "分析引擎最终通过封测将不同视角的诊断报表聚合压入 ZIP 离线下载工作包，全息刻画实验特征：",
        items: [
          {
            name: lang === "en" ? "Summary Report" : "全息体检总表 (Summary Report)",
            file: "Final_Deduplicated_Summary.xlsx",
            desc: lang === "en"
              ? "Macro overview. Aggregates all viable sequences, chain statuses, and parsed domains into standardized reporting schemas. Provides freeze-headers and color-coded status highlighters."
              : "最高特征宏观总表，将全聚类清洗后的序列状态、截段切割映射域进行制式报告汇总渲染，内置丰富的视觉染色标记帮助判断异常故障点。"
          },
          {
            name: lang === "en" ? "Paired Constructs" : "终极配对构造矩阵 (Paired Constructs)",
            file: "Final_antibody.xlsx",
            desc: lang === "en"
              ? "Extrapolated heavy and light chain assembly arrays across multi-sheet layouts tracking deduplicated instances."
              : "系统双流向比对抽取出的所有合格重长链关联耦合表，按靶物直接构建分子构造矩阵映射结构。"
          },
          {
            name: lang === "en" ? "Web View Export" : "WEB 浏览态快照导出 (Web View Export)",
            file: "08_Web_Edited_Sequences_Summary.csv",
            desc: lang === "en"
              ? "Re-exports dynamically generated and web-adjusted edits from the browser interface back over to standard CSV."
              : "实时获取你在本在线系统应用层面板做出的修改（重命名、改编号等），将其导出为干净、原生的无损标准 CSV 文本。"
          }
        ]
      }
    }
  };

  return (
    <div className="max-w-4xl mx-auto pb-12 bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden font-sans">
      <div className="bg-slate-50 border-b border-slate-200 p-6 sm:p-10 pb-8 relative">
        <div className="absolute top-8 right-8 flex bg-slate-200/60 p-1 rounded-xl shadow-sm backdrop-blur-sm border border-slate-200">
          <button 
            onClick={() => setLang('zh')}
            className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition-all duration-200 flex items-center gap-2 ${lang === 'zh' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
          >
            中文
          </button>
          <button 
            onClick={() => setLang('en')}
            className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition-all duration-200 flex items-center gap-2 ${lang === 'en' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
          >
            English
          </button>
        </div>
        <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900 flex items-center gap-3">
          <Info className="h-8 w-8 text-indigo-600 shrink-0" />
          {t.title}
        </h1>
        <p className="mt-4 text-base sm:text-lg text-slate-500 max-w-2xl leading-relaxed">
          {t.subtitle}
        </p>
      </div>

      <div className="p-6 sm:p-10 space-y-12">
        {/* Section 1 */}
        <section className="space-y-5">
          <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <UploadCloud className="h-6 w-6 text-indigo-500 shrink-0" />
            {t.sections.input.title}
          </h2>
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
            <p className="text-slate-600 leading-relaxed mb-6 font-medium">
              {t.sections.input.desc}
            </p>
            <div className="grid gap-4 sm:grid-cols-3">
              {t.sections.input.items.map((item, idx) => (
                <div key={idx} className="bg-slate-50 rounded-xl p-5 border border-slate-100">
                  <div className="font-bold text-slate-900 mb-2">{item.name}</div>
                  <p className="text-sm text-slate-600 leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Section 2 */}
        <section className="space-y-5">
          <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Settings2 className="h-6 w-6 text-indigo-500 shrink-0" />
            {t.sections.schemes.title}
          </h2>
          <p className="text-slate-600 leading-relaxed">
            {t.sections.schemes.desc}
          </p>
          <div className="grid sm:grid-cols-2 gap-4 mt-4">
            <div className="bg-slate-50 border border-slate-200 hover:border-indigo-200 transition-colors rounded-2xl p-6">
              <h3 className="font-bold text-lg text-slate-900 mb-2 flex items-center gap-2">
                <Dna className="w-5 h-5 text-indigo-600" />
                {t.sections.schemes.kabat.name}
              </h3>
              <p className="text-slate-600 leading-relaxed">
                {t.sections.schemes.kabat.desc}
              </p>
            </div>
            <div className="bg-slate-50 border border-slate-200 hover:border-indigo-200 transition-colors rounded-2xl p-6">
              <h3 className="font-bold text-lg text-slate-900 mb-2 flex items-center gap-2">
                <AlignLeft className="w-5 h-5 text-indigo-600" />
                {t.sections.schemes.imgt.name}
              </h3>
              <p className="text-slate-600 leading-relaxed">
                {t.sections.schemes.imgt.desc}
              </p>
            </div>
          </div>
        </section>

        {/* Section 3 */}
        <section className="space-y-5">
          <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <AlignLeft className="h-6 w-6 text-indigo-500 shrink-0" />
            {t.sections.reconstruction.title}
          </h2>
          <p className="text-slate-600 leading-relaxed">
            {t.sections.reconstruction.desc}
          </p>
          <div className="space-y-3">
            {t.sections.reconstruction.items.map((item, idx) => (
              <div key={idx} className="flex gap-4 p-4 rounded-xl hover:bg-slate-50 transition border border-transparent hover:border-slate-100">
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold text-sm">
                  {idx + 1}
                </div>
                <div>
                  <h4 className="font-bold text-slate-900">{item.name}</h4>
                  <p className="text-slate-600 mt-1">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Section 4 */}
        <section className="space-y-5">
          <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="h-6 w-6 text-indigo-500 shrink-0" />
            {t.sections.qc.title}
          </h2>
          <div className="overflow-x-auto border border-slate-200 rounded-2xl shadow-sm">
            <table className="w-full text-left border-collapse min-w-[700px]">
              <thead>
                <tr className="bg-slate-50 text-slate-700 text-sm">
                  <th className="p-4 border-b border-slate-200 font-bold tracking-wide w-1/6">{t.sections.qc.tableHeaders[0]}</th>
                  <th className="p-4 border-b border-slate-200 font-bold tracking-wide w-2/6">{t.sections.qc.tableHeaders[1]}</th>
                  <th className="p-4 border-b border-slate-200 font-bold tracking-wide w-3/6">{t.sections.qc.tableHeaders[2]}</th>
                </tr>
              </thead>
              <tbody className="text-sm divide-y divide-slate-100">
                {t.sections.qc.rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/50 transition-colors">
                    <td className={`p-4 font-black whitespace-nowrap text-${row.color}-600 bg-${row.color}-50/30`}>
                      {row.class}
                    </td>
                    <td className="p-4 font-mono text-[13px] font-semibold text-slate-800 break-words">
                      {row.name}
                    </td>
                    <td className="p-4 text-slate-600 leading-relaxed">
                      {row.desc}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Section 5 */}
        <section className="space-y-5">
          <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Layers className="h-6 w-6 text-indigo-500 shrink-0" />
            {t.sections.dedup.title}
          </h2>
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
            <p className="text-slate-600 leading-relaxed mb-6 font-medium">
              {t.sections.dedup.desc}
            </p>
            <div className="space-y-4">
              {t.sections.dedup.items.map((item, idx) => (
                <div key={idx} className="relative pl-6 before:absolute before:content-[''] before:left-0 before:top-[10px] before:w-2 before:h-2 before:rounded-full before:bg-indigo-400">
                  <h4 className="font-bold text-slate-900 mb-1">{item.name}</h4>
                  <p className="text-slate-600 leading-relaxed text-sm">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Section 6 */}
        <section className="space-y-5">
          <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <BarChart3 className="h-6 w-6 text-indigo-500 shrink-0" />
            {t.sections.metrics.title}
          </h2>
          <div className="grid sm:grid-cols-2 gap-4">
            {t.sections.metrics.items.map((item, idx) => (
              <div key={idx} className="p-5 bg-slate-50 border border-slate-200 rounded-2xl hover:bg-slate-100 transition duration-200 cursor-default">
                <h4 className="font-bold text-slate-900 mb-2">{item.name}</h4>
                <p className="text-sm text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Section 7 */}
        <section className="space-y-5">
          <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <FileOutput className="h-6 w-6 text-indigo-500 shrink-0" />
            {t.sections.export.title}
          </h2>
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6">
            <p className="text-slate-600 leading-relaxed mb-6">
              {t.sections.export.desc}
            </p>
            <div className="space-y-5">
              {t.sections.export.items.map((item, idx) => (
                <div key={idx} className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2">
                    <h4 className="font-bold text-slate-900">{item.name}</h4>
                    <span className="font-mono text-xs text-indigo-600 bg-indigo-50 px-2 py-1 rounded border border-indigo-100">
                      {item.file}
                    </span>
                  </div>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

      </div>
    </div>
  );
}

