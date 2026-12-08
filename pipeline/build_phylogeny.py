#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
==========================================================================================
脚本名称: build_phylogeny.py
所属项目: HybridomaMiner / IgBLAST_Analyse - 模块 8/9：系统发生与出版级图表渲染引擎
作者/架构: AIDD 管线架构组
最后更新: 2026-06

优化细节:
    1. 【溯源全貌查阅】不再依赖去重序列建树！彻底听取底层源 Final_Report.xlsx 的所有
       健康合规资产，真实映射全局突变分层与聚类统计情况！让重复的克隆簇在树中形成粗壮
       的一致性分支体系。
    2. 使用 Sequence_ID 作为树节点代号，抛弃对去重后 Origin_Clones 字段的束缚假定。
==========================================================================================
"""

import sys
import argparse
import logging
import subprocess
import numpy as np
import pandas as pd
from pathlib import Path
import matplotlib.pyplot as plt

try:
    from Bio import AlignIO, Phylo
    from Bio.Phylo.TreeConstruction import DistanceCalculator, DistanceTreeConstructor
    from openpyxl import Workbook
    from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
    from openpyxl.utils.dataframe import dataframe_to_rows
except ImportError:
    print("[致命错误] 缺失高级绘图或生信进化分析基础库！"); sys.exit(1)

logging.basicConfig(level=logging.INFO, format='[%(asctime)s] %(levelname)s: %(message)s', datefmt='%H:%M:%S', handlers=[logging.StreamHandler(sys.stdout)])
logger = logging.getLogger("Phylogeny")

def calculate_identity_matrix(alignment):
    num_seqs = len(alignment)
    names = [rec.id for rec in alignment]
    
    matrix = np.zeros((num_seqs, num_seqs))
    for i in range(num_seqs):
        for j in range(num_seqs):
            if i == j: matrix[i][j] = 100.0
            elif i < j:
                seq1, seq2 = alignment[i].seq, alignment[j].seq
                matches = sum(1 for a, b in zip(seq1, seq2) if a == b and a != '-')
                len1 = sum(1 for a in seq1 if a != '-')
                len2 = sum(1 for b in seq2 if b != '-')
                valid_len = min(len1, len2)
                identity = (matches / valid_len) * 100.0 if valid_len > 0 else 0.0
                matrix[i][j] = matrix[j][i] = identity
                
    df_matrix = pd.DataFrame(matrix, index=names, columns=names).round(2)
    max_sims = {s_id: (df_matrix.loc[s_id].drop(s_id).max() if not df_matrix.loc[s_id].drop(s_id).empty else 100.0) for s_id in df_matrix.index}
    return df_matrix, max_sims

def generate_excel_matrix(df_matrix, output_excel, threshold):
    wb = Workbook()
    hf = PatternFill(start_color="3B4142", end_color="3B4142", fill_type="solid")
    af = PatternFill(start_color="F5B7B1", end_color="F5B7B1", fill_type="solid")
    df = PatternFill(start_color="F2F2F2", end_color="F2F2F2", fill_type="solid")
    
    hfo = Font(color="FFFFFF", bold=True, size=11, name="Segoe UI")
    afo = Font(color="C0392B", bold=True, name="Segoe UI")
    dfo = Font(color="A6A6A6", italic=True, name="Segoe UI")
    rfo = Font(color="2C3E50", name="Segoe UI")
    
    al_c = Alignment(horizontal="center", vertical="center")
    bord = Border(left=Side(style="thin", color="E5E7E9"), bottom=Side(style="thin", color="E5E7E9"), right=Side(style="thin", color="E5E7E9"), top=Side(style="thin", color="E5E7E9"))
    
    ws1 = wb.active
    ws1.title = "Similarity_Matrix"
    
    headers = ["Seq_ID"] + list(df_matrix.columns)
    ws1.append(headers)
    for c in range(1, len(headers) + 1):
        cell = ws1.cell(row=1, column=c)
        cell.fill, cell.font, cell.alignment, cell.border = hf, hfo, al_c, bord

    for r_idx, (index, row) in enumerate(df_matrix.iterrows(), start=2):
        fc = ws1.cell(row=r_idx, column=1)
        fc.value, fc.fill, fc.font, fc.border, fc.alignment = index, hf, hfo, bord, Alignment(horizontal="left", vertical="center")
        
        for c_idx, val in enumerate(row, start=2):
            cell = ws1.cell(row=r_idx, column=c_idx)
            cell.value, cell.number_format, cell.alignment, cell.border = val, '0.00', al_c, bord
            
            if r_idx == c_idx: cell.fill, cell.font = df, dfo
            elif val >= threshold: cell.fill, cell.font = af, afo
            else: cell.font = rfo

    ws1.freeze_panes = 'B2'
    ws1.column_dimensions['A'].width = max([len(str(idx)) for idx in df_matrix.index] + [12]) + 4

    f_mat = df_matrix.copy()
    f_mat[f_mat < threshold] = np.nan
    ws2 = wb.create_sheet(title="Filtered_Matrix")
    for r in dataframe_to_rows(f_mat, index=True, header=True): ws2.append(r)
        
    ws2.freeze_panes = 'B2'
    for row in ws2.iter_rows(min_row=2, min_col=2):
        for cell in row:
            if isinstance(cell.value, (int, float)): cell.number_format, cell.font, cell.border = '0.00', rfo, bord
    wb.save(output_excel)

def draw_and_save_tree(tree, max_sims, output_svg, title_prefix):
    plt.clf()
    terminals = tree.get_terminals()
    nl = len(terminals)
    dh = max(10.0, nl * 0.45)
    fs = 14 if nl < 40 else (12 if nl < 80 else 10)

    fig, ax = plt.subplots(figsize=(16, dh))
    
    def label_func(node):
        if node.name and str(node.name).startswith("Inner"): return None
        elif node.is_terminal(): return f"{node.name}  [Max Identity Match: {max_sims.get(node.name, 0.0):.2f}%]"
        return node.name

    Phylo.draw(tree, label_func=label_func, do_show=False, axes=ax, branch_labels=None, label_colors={'default': '#34495E'})
    
    for text in ax.texts:
        content = text.get_text()
        if "[Max" in content: text.set_color('#2980B9'); text.set_fontsize(fs); text.set_fontweight('bold')
    
    for sp in ['top', 'right', 'left', 'bottom']: ax.spines[sp].set_visible(False)
    ax.yaxis.set_ticks([])
    ax.xaxis.set_ticks([])
    
    plt.title(f"Clustering Dendrogram - {title_prefix}\nHigh-Resolution Native Representation", fontsize=18, fontweight='bold', pad=25, color="#2C3E50")
    plt.tight_layout(rect=[0, 0, 0.9, 1]) 
    plt.savefig(output_svg, format='svg', dpi=300, transparent=True)
    plt.close()

def main():
    parser = argparse.ArgumentParser(description="模块 8/9: 基于全矩阵序列的系统发生图解", formatter_class=argparse.RawTextHelpFormatter)
    parser.add_argument("-i", "--input", required=True)
    parser.add_argument("-o_dir", required=True)
    parser.add_argument("-t", "--threshold", type=float, default=90.0)
    args = parser.parse_args()
    
    ipath, odir = Path(args.input), Path(args.o_dir)
    if not ipath.exists(): logger.error(f"[失败] 树图数据丢失: {ipath}"); sys.exit(1)
    odir.mkdir(parents=True, exist_ok=True)
    
    f_prefix = "Phylogeny_CDR3" if "CDR3" in ipath.name else "Phylogeny_VRegion"
    fa, al, xl, sg = odir / f"{f_prefix}.fasta", odir / f"{f_prefix}.aln", odir / f"{f_prefix}_Matrix.xlsx", odir / f"{f_prefix}_Tree.svg"
    
    try:
        df = pd.read_excel(ipath)
        if 'QC_Status' in df.columns: df = df[~df['QC_Status'].astype(str).str.startswith('Fatal')]
        df = df[df['Cut_Sequence'].notna()]
        df = df[df['Cut_Sequence'].astype(str).str.strip() != '']
        
        if len(df) < 2: logger.warning(f"    [!] 健康数据 {len(df)} 不足建树。"); sys.exit(0)
            
        id_map = {}
        with open(fa, 'w') as f:
            for idx, row in df.iterrows():
                # 直接通过原生底层主键追溯身份
                raw_id = row.get('sequence_id', f"Seq_{idx}")
                safe_id = f"Seq{idx+1:05d}"
                id_map[safe_id] = str(raw_id)
                f.write(f">{safe_id}\n{str(row['Cut_Sequence']).strip()}\n")
    except Exception as e:
        logger.error(f"[解析树干实体] 崩溃: {e}"); sys.exit(1)
        
    try: subprocess.run(["clustalw", f"-INFILE={fa}", "-OUTORDER=INPUT"], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    except subprocess.CalledProcessError as e: logger.error(f"对齐机故障: {e.stderr.decode('utf-8', errors='ignore')}"); sys.exit(1)

    try:
        aln = AlignIO.read(al, "clustal")
        for rec in aln: rec.id = id_map.get(rec.id, rec.id)
        mat, m_sim = calculate_identity_matrix(aln)
        generate_excel_matrix(mat, xl, args.threshold)
    except Exception as e: logger.error(f"矩阵裂化: {e}"); sys.exit(1)

    try:
        tree = DistanceTreeConstructor(DistanceCalculator('identity'), 'upgma').build_tree(aln)
        draw_and_save_tree(tree, m_sim, sg, title_prefix=f_prefix)
    except Exception as e: logger.error(f"枝丫绘图断层: {e}")

if __name__ == "__main__":
    main()
