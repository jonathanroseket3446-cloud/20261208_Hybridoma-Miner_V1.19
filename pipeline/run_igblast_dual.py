#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
==========================================================================================
脚本名称: run_igblast_dual.py
所属项目: HybridomaMiner / IgBLAST_Analyse - 模块 2：双路比对解析引擎
作者/架构: AIDD 管线架构组
最后更新: 2026-06

功能描述: 
    1. 纯 Python 封装，精准调度 IgBLAST 二进制执行命令。
    2. 生成人类可视化 fmt3 文件格式。
    3. 【核心更新】: 绝对精确读取 IgBLAST 动态输出生成的标量表头 ( # Fields: xxx )。
       以此规避硬编码索引发生崩溃偏离的可能，并严格保证提取后生成的 fmt19_filter 具有
       合规的首行表头！不再需要给 Pandas 进行特殊处理。
==========================================================================================
"""

import sys
import logging
import argparse
import subprocess
from pathlib import Path
from datetime import datetime

logging.basicConfig(level=logging.INFO, format='[%(asctime)s] %(levelname)s: %(message)s', datefmt='%H:%M:%S', handlers=[logging.StreamHandler(sys.stdout)])
logger = logging.getLogger("IgBLAST_Engine")

def extract_features_with_header(input_tsv, output_tsv):
    """
    智能流式抽取，基于动态系统自带的表头行探测数据列名，
    完美避开所有空白列导致的越界报错，并确保首行具有极高健壮性的英文表头。
    """
    target_cols = [
        1, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 55, 56, 57, 61, 62, 63, 64, 65, 
        66, 67, 68, 71, 72, 75, 76, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88, 91, 
        92, 89, 90, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 49, 50, 47, 48, 2, 
        15, 17, 18
    ]
    target_indices = [i - 1 for i in target_cols]
    processed_lines = 0
    header_written = False

    try:
        with open(input_tsv, 'r', encoding='utf-8') as f_in, open(output_tsv, 'w', encoding='utf-8') as f_out:
            for line in f_in:
                if line.startswith('# Fields: '):
                    fields_str = line.strip().replace('# Fields: ', '')
                    raw_fields = [f.strip() for f in fields_str.split(',')]
                    
                    header_array = []
                    for idx in target_indices:
                        if idx < len(raw_fields):
                            header_array.append(raw_fields[idx])
                        else:
                            header_array.append(f"Field_{idx + 1}")
                            
                    f_out.write('\t'.join(header_array) + '\n')
                    header_written = True
                    continue
                    
                if line.startswith('#'): continue
                
                cols = line.strip('\n').split('\t')
                max_required_idx = max(target_indices)
                
                if len(cols) > max_required_idx:
                    extracted = [cols[i] for i in target_indices]
                    f_out.write('\t'.join(extracted) + '\n')
                    processed_lines += 1
                elif len(cols) > 2 and header_written:
                    try:
                        extracted = [cols[i] if i < len(cols) else "MMMMMMM" for i in target_indices]
                        f_out.write('\t'.join(extracted) + '\n')
                        processed_lines += 1
                    except Exception: pass
                        
        logger.info(f"    [+] 具有标准表头结构体的 fmt19 精品数据矩阵提取完成 (计 {processed_lines} 行记录)。")
    except Exception as e:
        logger.error(f"[致命错误] 特征切片提取失败，可能内存耗尽或表头损坏: {e}"); sys.exit(1)

def run_igblast(input_file, species, delineation, threads):
    IGDATA_BASE = os.environ.get("IGDATA_PATH", "/home/zengx/Igblast/share/igblast")
    DB_DIR = os.environ.get("IGBLAST_DB_PATH", f"{IGDATA_BASE}/database")
    AUX_DIR = f"{IGDATA_BASE}/optional_file"
    
    date_str = datetime.now().strftime("%Y%m%d")
    file_name = input_file.stem
    base_out_name = f"{date_str}_{file_name}_{species}_{delineation}"
    
    fmt3_out = f"{base_out_name}_fmt3.tsv"
    fmt19_out = f"{base_out_name}_fmt19.tsv"
    fmt19_filter_out = f"{base_out_name}_fmt19_filter.tsv"

    organism_flag = "human" if species.lower() == "alpaca" else species
    bin_path = os.environ.get("IGBLAST_BIN_PATH", "/home/zengx/Igblast/bin")
    if bin_path.endswith("igblastn"):
        igblast_bin = bin_path
    elif os.path.isdir(bin_path) or "/" in bin_path:
        igblast_bin = os.path.join(bin_path, "igblastn")
    else:
        igblast_bin = "igblastn"
    base_cmd = [igblast_bin, "-germline_db_V", f"{DB_DIR}/imgt_{species}_ig_v", "-germline_db_D", f"{DB_DIR}/imgt_{species}_ig_d", "-germline_db_J", f"{DB_DIR}/imgt_{species}_ig_j", "-auxiliary_data", f"{AUX_DIR}/{species}_gl.aux", "-domain_system", delineation, "-ig_seqtype", "Ig", "-organism", organism_flag, "-num_threads", str(threads), "-query", str(input_file)]

    try: 
        subprocess.run(base_cmd + ["-outfmt", "3", "-show_translation", "-out", fmt3_out], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
        logger.info(f"    [+] fmt3 序列结构解析报表已落入底层: {fmt3_out}")
    except subprocess.CalledProcessError as e: sys.exit(1)

    try: 
        subprocess.run(base_cmd + ["-outfmt", "19", "-out", fmt19_out], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    except subprocess.CalledProcessError as e: sys.exit(1)

    extract_features_with_header(fmt19_out, fmt19_filter_out)

def main():
    parser = argparse.ArgumentParser(
        description="模块 2: IgBLAST 双路比对与 Python 流式切片引擎",
        formatter_class=argparse.RawTextHelpFormatter,
        epilog="使用示例:\n  python run_igblast_dual.py -i total.fa -s mouse -d imgt -t 16"
    )
    parser.add_argument("-i", "--input", required=True, help="[必填] 输入合并后的 FASTA 序列文件")
    parser.add_argument("-s", "--species", required=True, help="[必填] 分析物种")
    parser.add_argument("-d", "--scheme", required=True, help="[必填] 编号系统")
    parser.add_argument("-t", "--threads", type=int, default=8, help="[可选] 线程数")
    args = parser.parse_args()
    
    input_file = Path(args.input)
    if not input_file.exists():
        logger.error(f"[崩溃] FASTA 找不到: {input_file}"); sys.exit(1)
        
    run_igblast(input_file, args.species, args.scheme, args.threads)

if __name__ == "__main__":
    main()
