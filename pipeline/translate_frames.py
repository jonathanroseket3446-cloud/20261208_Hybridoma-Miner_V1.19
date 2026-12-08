#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
==========================================================================================
脚本名称: translate_frames.py
所属项目: HybridomaMiner / IgBLAST_Analyse - 模块 4：多读码框推演翻译引擎
作者/架构: AIDD 管线架构组
最后更新: 2026-06

功能描述: 
    细胞级核糖体模拟引擎，执行完整三相翻译流推演实验，保存至检索用翻译大池。
    【重要修复】: 核酸序列中的 Gap ("-") 已经被清理，以此防止 Biopython 崩溃报错: 
    BiopythonWarning: Codon 'GT-' is invalid
==========================================================================================
"""

import sys
import logging
import argparse
from pathlib import Path

try:
    from Bio.Seq import Seq
except ImportError:
    sys.exit(1)

logging.basicConfig(level=logging.INFO, format='[%(asctime)s] %(levelname)s: %(message)s', datefmt='%H:%M:%S', handlers=[logging.StreamHandler(sys.stdout)])
logger = logging.getLogger("Translate_Frames")

def safe_translate(nuc_str):
    if not nuc_str or len(nuc_str) < 3: return ""
    # 【防御性编程】: 强制剔除 Gap 符号，防止 Biopython 由于读取到如 `GT-` 导致无法识别和抛出 RuntimeError 崩溃退出
    nuc_str = nuc_str.replace('-', '')
    
    remainder = len(nuc_str) % 3
    if remainder != 0: nuc_str = nuc_str[:-remainder]
    return str(Seq(nuc_str).translate())

def build_translation_pool(input_nuc, output_pool):
    count = 0
    try:
        with open(input_nuc, 'r', encoding='utf-8') as f_in, open(output_pool, 'w', encoding='utf-8') as f_out:
            f_out.write("Seq_ID\tFrame_1\tFrame_2\tFrame_3\n")
            try: next(f_in) # Skip header
            except StopIteration: return
            
            for line in f_in:
                cols = line.strip('\n').split('\t')
                if len(cols) < 2: continue
                
                seq_id, nuc_seq = cols[0], cols[1]
                f1 = safe_translate(nuc_seq)
                f2 = safe_translate(nuc_seq[1:])
                f3 = safe_translate(nuc_seq[2:])
                
                f_out.write(f"{seq_id}\t{f1}\t{f2}\t{f3}\n")
                count += 1
                
        logger.info(f"    [√] 基于极短耗时的内存遍历，完成三级核糖体推演共 {count} 条序列池。")
    except Exception as e:
        logger.error(f"[翻译引擎熔断] {e}"); sys.exit(1)

def main():
    parser = argparse.ArgumentParser(description="模块 4: 多读码框推演翻译引擎", formatter_class=argparse.RawTextHelpFormatter)
    parser.add_argument("-i", "--input", required=True, help="[必填] 输入核酸提取结果")
    parser.add_argument("-o", "--output", required=True, help="[必填] 输出三相翻译结果")
    args = parser.parse_args()
    build_translation_pool(Path(args.input), Path(args.output))

if __name__ == "__main__":
    main()
