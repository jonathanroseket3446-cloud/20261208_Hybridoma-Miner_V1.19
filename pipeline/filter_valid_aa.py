#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
==========================================================================================
脚本名称: filter_valid_aa.py
所属项目: HybridomaMiner / IgBLAST_Analyse - 模块 5：真实性双向校验防伪引擎
作者/架构: AIDD 管线架构组
最后更新: 2026-06

功能描述: 
    接收上游生成的 3 级全景框架表与核心氨基酸资产表。
    进行逐元素对比追寻移码真相，并进行极高智慧的 Gap 错位避让与终端密码补偿，
    输出安全修复状态并赋上标准的校验数据头表结构。
==========================================================================================
"""

import sys
import logging
import argparse
from pathlib import Path

logging.basicConfig(level=logging.INFO, format='[%(asctime)s] %(levelname)s: %(message)s', datefmt='%H:%M:%S', handlers=[logging.StreamHandler(sys.stdout)])
logger = logging.getLogger("Filter_Valid_AA")

def validate_sequences(trans_pool_file, amino_file, output_file):
    t_pool = {}
    with open(trans_pool_file, 'r', encoding='utf-8') as fp:
        try: next(fp)
        except StopIteration: pass
        for line in fp:
            c = line.strip('\n').split('\t')
            if len(c) == 4: t_pool[c[0]] = [c[1], c[2], c[3]]

    match_count, missing = 0, 0
    with open(amino_file, 'r', encoding='utf-8') as fa, open(output_file, 'w', encoding='utf-8') as fo:
        # 重构时务必追加头部列名，帮助 pandas join。
        fo.write("Seq_ID\tMatched_Frame_Seq\tTranslation_Frame\tValidated_AA\n")
        try: next(fa)
        except StopIteration: return
        
        for line in fa:
            c = line.strip('\n').split('\t')
            if len(c) < 2: continue
            
            seq_id, raw_aa = c[0], c[1]
            germline_aa = c[2] if len(c) > 2 else ""
            clean_aa = raw_aa.replace('-', '')
            
            matched_seq, matched_frame = None, "Unknown_Frame"
            if seq_id in t_pool:
                for idx, fs in enumerate(t_pool[seq_id]):
                    if clean_aa in fs:
                        matched_seq, matched_frame = fs, f"Frame_{idx+1}"
                        break
                        
            if matched_seq:
                rep_seq = list(matched_seq)
                st_idx = matched_seq.find(clean_aa)
                if st_idx != -1 and germline_aa:
                    cont_idx = st_idx
                    for i, aa in enumerate(raw_aa):
                        if aa != '-':
                            if aa == '*':
                                g_aa = germline_aa[i] if i < len(germline_aa) else 'X'
                                if g_aa in ['-', 'N', '*', 'M', '']: rep_seq[cont_idx] = 'X'
                                else: rep_seq[cont_idx] = g_aa
                            cont_idx += 1
                fo.write(f"{seq_id}\t{matched_seq}\t{matched_frame}\t{''.join(rep_seq)}\n")
                match_count += 1
            else:
                fo.write(f"{seq_id}\tno_find\tUnknown_Frame\tno_find\n")
                missing += 1

    logger.info(f"    [√] 【补偿修复仪】清算闭环完成。靶向锁定并修正胚系序列 {match_count} 缕。")

def main():
    parser = argparse.ArgumentParser(description="模块 5: 真实性双向校验防伪引擎", formatter_class=argparse.RawTextHelpFormatter)
    parser.add_argument("-i_trans", required=True)
    parser.add_argument("-i_aa", required=True)
    parser.add_argument("-o", required=True)
    args = parser.parse_args()
    validate_sequences(Path(args.i_trans), Path(args.i_aa), Path(args.o))

if __name__ == "__main__":
    main()
