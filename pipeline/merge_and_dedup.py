#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
==========================================================================================
脚本名称: merge_and_dedup.py
所属项目: HybridomaMiner / IgBLAST_Analyse - 模块 7：数据全景缝合与 Excel 报表美化引擎
作者/架构: AIDD 管线架构组
最后更新: 2026-06

优化细节:
    1. 【结构锚定】：首行冻结改为单元格冻结（'B2' / 'C2'）。
    2. 【自动列宽】：严密绑定表头字符串字符宽度上限自适应，去除正文宽度干扰导致的无限膨胀。
    3. 【颜色高亮】：对不同安全分级的 QC 报告添加红、绿、黄高辨识色度。
    4. 【终极快照报表】：提供 Summary excel, 从原始表中抽取定制化列。
==========================================================================================
"""

import sys
import logging
import argparse
import pandas as pd
from pathlib import Path

try:
    from openpyxl import load_workbook
    from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
except ImportError:
    sys.exit(1)

logging.basicConfig(level=logging.INFO, format='[%(asctime)s] %(levelname)s: %(message)s', datefmt='%H:%M:%S')
logger = logging.getLogger("Merge_And_Dedup")

def style_excel_file(file_path, is_dedup=False, is_summary=False, freeze_target='B2'):
    try:
        wb = load_workbook(file_path)
        
        for ws in wb.worksheets:
            if ws.views.sheetView: ws.views.sheetView[0].showGridLines = True
            ws.freeze_panes = freeze_target

            header_fill = PatternFill(start_color="3B4142", end_color="3B4142", fill_type="solid")
            header_font = Font(name="Segoe UI", size=11, bold=True, color="FFFFFF")
            reg_font = Font(name="Segoe UI", size=10)
            
            alert_f = Font(name="Segoe UI", size=10, bold=True, color="E74C3C")  
            warn_f = Font(name="Segoe UI", size=10, bold=True, color="F39C12") 
            pass_f = Font(name="Segoe UI", size=10, bold=True, color="27AE60")   
            
            al_c = Alignment(horizontal="center", vertical="center")
            al_l = Alignment(horizontal="left", vertical="center")
            bord = Border(left=Side(style="thin", color="DFDFDF"), bottom=Side(style="thin", color="DFDFDF"), right=Side(style="thin", color="DFDFDF"), top=Side(style="thin", color="DFDFDF"))

            qc_idx, cnt_idx = -1, -1
            for i in range(1, ws.max_column + 1):
                c = ws.cell(row=1, column=i)
                c.fill, c.font, c.alignment, c.border = header_fill, header_font, al_c, bord
                if c.value == "QC_Status": qc_idx = i
                if c.value == "Clone_Count": cnt_idx = i
                
                # 基于首行中英文字符进行宽度的严格把控，不让下面拉胯的长氨基酸序列把单元格撑破屏幕
                header_str = str(c.value or "Cell")
                ws.column_dimensions[c.column_letter].width = max(15, len(header_str) + 6)

            ws.row_dimensions[1].height = 24
            for r in range(2, ws.max_row + 1):
                ws.row_dimensions[r].height = 18
                for c in range(1, ws.max_column + 1):
                    cell = ws.cell(row=r, column=c)
                    cell.font, cell.border, cell.alignment = reg_font, bord, al_l
                    if c == qc_idx and cell.value:
                        v = str(cell.value)
                        if "Pass" in v: cell.font = pass_f
                        elif "Fatal" in v: cell.font = alert_f
                        else: cell.font = warn_f
                    if c == cnt_idx and cell.value:
                        cell.font = Font(name="Segoe UI", size=10, bold=True, color="2980B9")
                        
        wb.save(file_path)
    except Exception as e:
        logger.error(f"    [警告] 美化打断: {e}")

def process_data(f_ig, f_val, f_cut, o_fin, o_ded, o_sum):
    try:
        df_ig = pd.read_csv(f_ig, sep='\t', dtype=str)
        df_va = pd.read_csv(f_val, sep='\t', dtype=str)
        df_cu = pd.read_csv(f_cut, sep='\t', dtype=str)
        
        sid = df_ig.columns[0]
        valid_sid = df_va.columns[0] 
        cut_sid = df_cu.columns[0]
        
        m1 = pd.merge(df_ig, df_va, left_on=sid, right_on=valid_sid, how='inner')
        m2 = pd.merge(m1, df_cu, left_on=sid, right_on=cut_sid, how='inner')
        
        if valid_sid != sid: m2.drop(columns=[valid_sid], inplace=True, errors='ignore')
        if cut_sid != sid: m2.drop(columns=[cut_sid], inplace=True, errors='ignore')
        m2.drop(columns=['Trans_Frame_Drop'], inplace=True, errors='ignore')
        
        ordered = [c for c in m2.columns if c not in ['Translation_Frame', 'Repaired_Sequence', 'QC_Status']] + ['Translation_Frame', 'Repaired_Sequence', 'QC_Status']
        m2 = m2[[c for c in ordered if c in m2.columns]]
        m2.to_excel(o_fin, index=False)
        
        valid = m2[~m2['QC_Status'].astype(str).str.startswith('Fatal')].copy()
        valid['v_call'] = valid['v_call'].fillna('UnkV')
        valid['j_call'] = valid['j_call'].fillna('UnkJ')
        valid['Abnumber_CDR3'] = valid['Abnumber_CDR3'].fillna('UnkCDR3')
        
        valid['CID'] = valid['v_call'] + "_" + valid['j_call'] + "_" + valid['Abnumber_CDR3']
        track = valid.groupby('CID')[sid].apply(list).reset_index()
        track.rename(columns={sid: 'Origin_Clones'}, inplace=True)
        track['Clone_Count'] = track['Origin_Clones'].apply(len)
        track['Origin_Clones'] = track['Origin_Clones'].apply(lambda x: ", ".join(x))
        
        # ---------------------------------------------------------
        # 单链代表序列优选策略 (Representative Sequence Selection)
        # 1. 频数最高 (Most frequent Cut_Sequence within CID)
        # 2. 序列最长 (Longest sequence fallback if frequencies tie)
        # 3. 字母序排列 (Alphabetical sorted fallback)
        # ---------------------------------------------------------
        valid['Temp_CutSeq'] = valid['Cut_Sequence'].fillna('')
        seq_counts = valid.groupby(['CID', 'Temp_CutSeq']).size().reset_index(name='Seq_Frequency')
        seq_counts['Seq_Len'] = seq_counts['Temp_CutSeq'].apply(len)
        seq_counts = seq_counts.sort_values(by=['CID', 'Seq_Frequency', 'Seq_Len', 'Temp_CutSeq'], ascending=[True, False, False, True])
        
        best_seqs = seq_counts.drop_duplicates(subset=['CID'], keep='first')
        
        # 将最佳代表序列合并回原始 valid，并保留每组的第一行作为该特征组代表行
        best_valid = pd.merge(valid, best_seqs[['CID', 'Temp_CutSeq']], on=['CID', 'Temp_CutSeq'], how='inner')
        dd = best_valid.drop_duplicates(subset=['CID'], keep='first').copy()
        dd.drop(columns=['Temp_CutSeq'], inplace=True, errors='ignore')
        
        fd = pd.merge(dd, track, on='CID', how='left').sort_values('Clone_Count', ascending=False).drop(columns=['CID'])
        fd.to_excel(o_ded, index=False)

        # -----------------------------
        # Generate Final_antibody.xlsx
        # -----------------------------
        clone_map_VH = {}
        clone_map_VL = {}
        
        for idx, row in fd.iterrows():
            seq = row.get('Cut_Sequence', '')
            if not seq and 'Final_Sequence' in row:
                seq = row['Final_Sequence']
            clones_str = row.get('Origin_Clones', '')
            if pd.isna(seq) or pd.isna(clones_str) or not str(clones_str).strip():
                continue
                
            clones = [c.strip() for c in str(clones_str).split(',')]
            for c in clones:
                if c.endswith('H'):
                    ab_num = c[:-1]
                    clone_map_VH[ab_num] = seq
                elif c.endswith('L'):
                    ab_num = c[:-1]
                    clone_map_VL[ab_num] = seq
                    
        all_abs = set(clone_map_VH.keys()) | set(clone_map_VL.keys())
        paired_list = []
        # Custom sorting logic for alphabetic+numeric IDs
        import re
        def sort_key(s):
            return [int(text) if text.isdigit() else text.lower() for text in re.split('([0-9]+)', s)]
            
        for ab in sorted(list(all_abs), key=sort_key):
            vh = clone_map_VH.get(ab, 'NA')
            vl = clone_map_VL.get(ab, 'NA')
            paired_list.append({'Antibody_Number': ab, 'VH': vh, 'VL': vl})
            
        df_paired = pd.DataFrame(paired_list)
        
        paired_groups = {}
        for item in paired_list:
            pair = (item['VH'], item['VL'])
            if pair not in paired_groups:
                paired_groups[pair] = []
            paired_groups[pair].append(item['Antibody_Number'])
            
        dedup_paired = []
        for pair, abs_list in paired_groups.items():
            sorted_abs = sorted(abs_list, key=sort_key)
            dedup_paired.append({
                'Antibody_Number': sorted_abs[0],
                'VH': pair[0],
                'VL': pair[1],
                'Duplicate_Count': len(sorted_abs),
                'Duplicate_Antibody_Numbers': ', '.join(sorted_abs)
            })
            
        df_dedup_paired = pd.DataFrame(dedup_paired)
        if not df_dedup_paired.empty:
            df_dedup_paired = df_dedup_paired.sort_values('Duplicate_Count', ascending=False)
            
        # Sheet3: exclude rows where VH or VL contains NA
        if not df_dedup_paired.empty:
            df_dedup_paired_clean = df_dedup_paired[~((df_dedup_paired['VH'].isna()) | (df_dedup_paired['VH'] == 'NA') | (df_dedup_paired['VH'] == 'N/A') | (df_dedup_paired['VL'].isna()) | (df_dedup_paired['VL'] == 'NA') | (df_dedup_paired['VL'] == 'N/A'))]
        else:
            df_dedup_paired_clean = pd.DataFrame()

        o_antibody = o_sum.parent / "Final_antibody.xlsx"
        with pd.ExcelWriter(o_antibody, engine='openpyxl') as writer:
            df_paired.to_excel(writer, sheet_name='Sheet1', index=False)
            df_dedup_paired.to_excel(writer, sheet_name='Sheet2', index=False)
            df_dedup_paired_clean.to_excel(writer, sheet_name='Sheet3', index=False)
        style_excel_file(o_antibody, freeze_target='A2')

        # 构造终极 Summary
        with pd.ExcelWriter(o_sum, engine='openpyxl') as writer:
            r1_cols = ['sequence_id', 'locus', 'productive', 'rev_comp', 'complete_vdj', 'Validated_AA', 'Cut_Sequence', 'QC_Status']
            df1 = m2[[c for c in r1_cols if c in m2.columns]].copy()
            if 'Cut_Sequence' in df1.columns:
                df1.rename(columns={'Cut_Sequence': 'Final_sequence'}, inplace=True)
            df1.to_excel(writer, sheet_name='Final_Report_Extract', index=False)
            
            r2_cols = ['Cut_Sequence', 'QC_Status', 'Origin_Clones', 'Clone_Count']
            df2 = fd[[c for c in r2_cols if c in fd.columns]].copy()
            if 'Cut_Sequence' in df2.columns:
                df2.rename(columns={'Cut_Sequence': 'Final_sequence'}, inplace=True)
            df2.to_excel(writer, sheet_name='Dedup_Summary_Extract', index=False)

        # 执行高级美术渲染封装
        style_excel_file(o_fin, freeze_target='B2')
        style_excel_file(o_ded, freeze_target='B2')
        style_excel_file(o_sum, freeze_target='B2')

        logger.info(f"    [√] ODF/P-Data 聚合装订竣工。大表引擎交付超级聚类 {len(fd)} 组特征！")
    except Exception as e:
        logger.error(f"缝合时爆炸: {e}"); sys.exit(1)

def main():
    parser = argparse.ArgumentParser(description="模块 7: 全景数据缝合、美术化渲染与定制抽取", formatter_class=argparse.RawTextHelpFormatter)
    parser.add_argument("-i_igblast", required=True)
    parser.add_argument("-i_val", required=True)
    parser.add_argument("-i_cut", required=True)
    parser.add_argument("-o_final", required=True)
    parser.add_argument("-o_dedup", required=True)
    parser.add_argument("-o_summary", required=True)
    args = parser.parse_args()
    process_data(Path(args.i_igblast), Path(args.i_val), Path(args.i_cut), Path(args.o_final), Path(args.o_dedup), Path(args.o_summary))

if __name__ == "__main__":
    main()
