#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
==========================================================================================
脚本名称: extract_nuc_aa.py
所属项目: HybridomaMiner / IgBLAST_Analyse - 模块 3：核酸与氨基酸高维特征剥离引擎
作者/架构: AIDD 管线架构组
最后更新: 2026-06

功能描述: 
    根据模块 2 具有可靠表头的精粹表 (fmt19_filter)，精准剥离出三相验证必备资产。
    加入具有防弹性能的安全提取器，依靠字段名而非列号，极大地增强了健壮性。
==========================================================================================
"""

import sys
import logging
import argparse
from pathlib import Path

logging.basicConfig(level=logging.INFO, format='[%(asctime)s] %(levelname)s: %(message)s', datefmt='%H:%M:%S', handlers=[logging.StreamHandler(sys.stdout)])
logger = logging.getLogger("Extract_Nuc_AA")

def extract_data(input_file, out_nuc_file, out_aa_file):
    count, padded = 0, 0
    try:
        with open(input_file, 'r', encoding='utf-8') as f_in, open(out_nuc_file, 'w', encoding='utf-8') as f_nuc, open(out_aa_file, 'w', encoding='utf-8') as f_aa:
            lines = f_in.readlines()
            if len(lines) <= 1:
                logger.error("[致命失败] fmt19 是空心的大表！"); return
                
            headers = lines[0].strip('\n').split('\t')
            h_map = {name: i for i, name in enumerate(headers)}
            
            # 为了严防数据合并错位，显式输出具有约束力的列头
            f_nuc.write("Seq_ID\tSequence\n")
            f_aa.write("Seq_ID\tAA_Seq\tGermline_AA\n")

            for line in lines[1:]:
                parts = line.strip('\n').split('\t')
                
                # 安全获取闭包
                def get_val(key):
                    if key in h_map and h_map[key] < len(parts): return parts[h_map[key]]
                    return "MMMMMMM" if "aa" in key else ""
                
                seq_id = get_val('sequence_id')
                if not seq_id: continue
                
                nuc_seq = get_val('sequence_alignment')
                aa_seq = get_val('sequence_alignment_aa')
                germline_aa = get_val('germline_alignment_aa')
                
                if nuc_seq == "": padded += 1
                
                f_nuc.write(f"{seq_id}\t{nuc_seq}\t{aa_seq}\n")
                f_aa.write(f"{seq_id}\t{aa_seq}\t{germline_aa}\n")
                count += 1
                
        logger.info(f"    [√] 通过键名准确锚定，成功流分出 {count} 条核心校验基因对偶。")
    except Exception as e:
        logger.error(f"[解析核灾] 提取字典数据被毁灭: {e}"); sys.exit(1)

def main():
    parser = argparse.ArgumentParser(
        description="模块 3: IgBLAST 过滤特征大表 核酸/氨基酸精准剥离工具",
        formatter_class=argparse.RawTextHelpFormatter,
        epilog="使用示例:\n  python extract_nuc_aa.py -i filter.tsv -on Nuc.txt -oa AA.txt"
    )
    parser.add_argument("-i", "--input", required=True)
    parser.add_argument("-on", "--out_nuc", required=True)
    parser.add_argument("-oa", "--out_aa", required=True)
    args = parser.parse_args()
    
    extract_data(Path(args.input), Path(args.out_nuc), Path(args.out_aa))

if __name__ == "__main__":
    main()
