#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
==========================================================================================
脚本名称: generate_word_report.py
所属项目: HybridomaMiner / IgBLAST_Analyse - 模块 10：出版级 Word 说明报告生成引擎
作者/架构: AIDD 管线架构组
最后更新: 2026-06

脚本规范:
    - 采用 python-docx 库生成美观的 Word (docx) 格式结题小结。
    - 包含算法说明、去重逻辑与 QC 控制表等理论参数。
    - 统一采用“微软雅黑”中文字体与“Segoe UI”或等宽英文字体。
    - 可与上游脚本（汇聚统计）无缝连接。

参数帮助:
    -i_final   输入的 Final_Report.xlsx 路径
    -i_dedup   输入的 Final_Deduplicated_Summary.xlsx 路径
    -o_doc     输出的报告文件路径 (如 Summary_Report.docx)
==========================================================================================
"""

import os
import sys
import argparse
import pandas as pd
from pathlib import Path

try:
    from docx import Document
    from docx.shared import Pt, Inches, RGBColor
    from docx.enum.text import WD_ALIGN_PARAGRAPH
    from docx.oxml.ns import qn
except ImportError:
    print("[致命错误] 缺失 python-docx 库！请执行 `pip install python-docx` 后再使用。")
    sys.exit(1)

def apply_font_yahei(run):
    """强制给文本 Run 施加微软雅黑中文字体"""
    run.font.name = 'Microsoft YaHei'
    run._element.rPr.rFonts.set(qn('w:eastAsia'), 'Microsoft YaHei')

def add_heading(doc, text, level=1):
    h = doc.add_heading(level=level)
    run = h.add_run(text)
    apply_font_yahei(run)
    run.font.bold = True
    if level == 1:
        run.font.size = Pt(20)
        run.font.color.rgb = RGBColor(0x29, 0x80, 0xB9)
    elif level == 2:
        run.font.size = Pt(16)
        run.font.color.rgb = RGBColor(0x2C, 0x3E, 0x50)
    else:
        run.font.size = Pt(14)

def generate_report(f_fin, f_dedup, out_path):
    # 读取统计数据
    try:
        df_fin = pd.read_excel(f_fin)
        df_dedup = pd.read_excel(f_dedup)
        total_seqs = len(df_fin)
        dedup_seqs = len(df_dedup)
    except Exception as e:
        print(f"[警告] 无法读取 Excel 结果，将生成空模板报告。原因: {e}")
        total_seqs = "N/A"
        dedup_seqs = "N/A"

    doc = Document()
    
    # 全局默认字体设置
    style = doc.styles['Normal']
    style.font.name = 'Microsoft YaHei'
    style.font.size = Pt(11)
    style._element.rPr.rFonts.set(qn('w:eastAsia'), 'Microsoft YaHei')
    
    # 标题
    title = doc.add_paragraph()
    title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    trun = title.add_run("HybridomaMiner 抗体序列挖掘分析实验报告")
    apply_font_yahei(trun)
    trun.font.size = Pt(24)
    trun.font.bold = True
    trun.font.color.rgb = RGBColor(44, 62, 80)
    
    doc.add_paragraph("\n")
    
    # ---------------- 1. 结果分析摘要 ---------------- #
    add_heading(doc, "1. 核心结果摘要", level=1)
    p1 = doc.add_paragraph()
    run = p1.add_run(f"本次分析流水线总共处理并校验了 {total_seqs} 条包含潜在抗体分子的测序片段。在经过严格的序列过滤、翻译三相推迟、端部修复以及高维克隆聚类后，最终获得了 ")
    apply_font_yahei(run)
    
    run_b = p1.add_run(f"{dedup_seqs}")
    run_b.font.bold = True
    run_b.font.color.rgb = RGBColor(0xE7, 0x4C, 0x3C)
    
    run2 = p1.add_run(" 个极具代表性的非冗余优势克隆家族（Deduplicated CDR3 groups）。有关所有去重和原始克隆的对比结果记录于随附的 Summary_Report 表格中。")
    apply_font_yahei(run2)
    
    doc.add_paragraph("\n")
    
    # ---------------- 2. 核心算法与参数说明 ---------------- #
    add_heading(doc, "2. 序列分析与重构算法说明", level=1)
    add_heading(doc, "2.1 IGBlast 免疫图谱锚定策略", level=2)
    p_igblast = doc.add_paragraph()
    r_ig = p_igblast.add_run("系统通过多线程并行的 IgBLAST 解析内核提取核酸序列特征，与高置信度的胚系参考集 (Germline DB) 进行局部映射匹配，精准定位每个输入的框架区 (FR1-FR4) 及互补决定区 (CDR1-CDR3) 坐标边界。")
    apply_font_yahei(r_ig)
    
    add_heading(doc, "2.2 氨基酸移码修复与 QC 控制系统", level=2)
    p_qc = doc.add_paragraph()
    r_qc = p_qc.add_run("为了克服测序误差（如内部插入/缺失造成的移码 Frame-shift）和外源性片段残留，我们配置了：\n"
             "• 纯氨基酸过滤 (QC Filter)：拦截并移除终止密码子异常的数据。\n"
             "• 端部动态断层嫁接 (Domain Grafting)：在保证 CDR3 分子引擎完整性的前提下，对于两端 FR1/FR4 区序列不足的情况，执行智能参考基因胚系修补以完善全构象序列。")
    apply_font_yahei(r_qc)
    
    add_heading(doc, "2.3 多维特征降维去重算法", level=2)
    p_dedup = doc.add_paragraph()
    r_dedup = p_dedup.add_run("所有合格序列执行了严格特征提取，去重聚类（Deduplication）的标准严格基于：\n"
             "1. 同源 V 基因座 (V_call)\n"
             "2. 同源 J 基因座 (J_call)\n"
             "3. 绝对一致的 CDR3 氨基酸主干序列。\n"
             "相同组合的序列被并入单一支系 (Clone Family)，并在结果中计算丰度频次 (Clone_Count)，频次最高者往往为优选杂交瘤。")
    apply_font_yahei(r_dedup)
    
    doc.add_paragraph("\n")
    
    # ---------------- 3. QC 分类矩阵定义 ---------------- #
    add_heading(doc, "3. 序列质量评估 (QC_Status) 分级字典", level=1)
    
    table = doc.add_table(rows=1, cols=3)
    table.style = 'Table Grid'
    hdr_cells = table.rows[0].cells
    for i, title in enumerate(["状态分级", "特征关键词", "生物学指导含义"]):
        run = hdr_cells[i].paragraphs[0].add_run(title)
        run.font.bold = True
        apply_font_yahei(run)
    
    rows_data = [
        ("Pass", "Pass", "高清晰度贯穿序列。拥有完整的 CDR3 和两侧 FR 区，无需严重修补。"),
        ("Pass", "Infilled", "序列中部发生过合理的胚系序列修补，或末端断口被无损接合，可安全进入进化树分析。"),
        ("Warning", "Contains_Unknown_X / Masked_Unresolved_X", "非结构重塑区含有不明氨基酸 X，不致命，但可能会直接影响折叠模型，提醒手动核查。"),
        ("Warning", "Missing_FR4_End / Missing_FR1_Start", "末端截断且因参考数据不足而修补失败。通常不影响直接的受体识别能力。"),
        ("Fatal", "Fatal_No_CDR3", "致命缺陷：完全丢失了决定抗原特异性的 CDR3 结构域，直接从成药候选排除。")
    ]
    
    for c1, c2, c3 in rows_data:
        row_cells = table.add_row().cells
        run_1 = row_cells[0].paragraphs[0].add_run(c1); apply_font_yahei(run_1)
        run_2 = row_cells[1].paragraphs[0].add_run(c2); apply_font_yahei(run_2)
        run_3 = row_cells[2].paragraphs[0].add_run(c3); apply_font_yahei(run_3)
    
    doc.add_paragraph("\n")
    
    # ---------------- 4. 进化树拓扑分析说明 ---------------- #
    add_heading(doc, "4. 进化树系统发生拓扑分析与 Identity 说明", level=1)
    p_phy = doc.add_paragraph()
    r_phy = p_phy.add_run("本系统通过多重序列比对 (MSA) 技术构建全量结构域及专属 CDR3 结构域进化树。\n"
                          "【一致性矩阵 (Identity)】：节点之间的距离通过 Identity 评分定义。我们摒弃了包含大量 Gap 的空占比，将算法修正为只计算有效折叠重叠区的相似度。因此，两段完全吻合的实存测序片段 Identity 得分始终为 100%。")
    apply_font_yahei(r_phy)
    
    doc.save(out_path)
    print(f"[模块 10] ODF Word 实验报告完美绘制并交付 -> {out_path}")

def main():
    parser = argparse.ArgumentParser(description="生成精美的 Word 最终报告")
    parser.add_argument("-i_final", required=True)
    parser.add_argument("-i_dedup", required=True)
    parser.add_argument("-o_doc", required=True)
    args = parser.parse_args()
    
    generate_report(args.i_final, args.i_dedup, args.o_doc)

if __name__ == "__main__":
    main()
