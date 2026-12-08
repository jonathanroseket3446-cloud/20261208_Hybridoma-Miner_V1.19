#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
==========================================================================================
脚本名称: seq_parser.py
所属项目: HybridomaMiner - 模块 1：全自动序列解析与自然排序合并引擎
作者: AIDD 管线架构组
最后更新: 2026-06

功能描述: 
    将零散序列文件 (.fasta, .fa, .seq) 进行智能优先级过滤、洗脱清洗、
    以及合规化检查，最终按自然排序法输出合并的 FASTA 和 CSV 报表。
    
【规范性修正】:
    添加完整的参数注释，并在报错时给予明确的指导。
==========================================================================================
"""

import re
import csv
import sys
import logging
import argparse
from pathlib import Path

logging.basicConfig(level=logging.INFO, format='[%(asctime)s] %(levelname)s: %(message)s', datefmt='%H:%M:%S', handlers=[logging.StreamHandler(sys.stdout)])
logger = logging.getLogger("SeqParser")

def clean_sequence_string(raw_str):
    cleaned = re.sub(r'[^A-Za-z]', '', raw_str).upper()
    if len(cleaned) > 0:
        valid_dna = set("ATCGN")
        invalid_chars = set(cleaned) - valid_dna
        if len(invalid_chars) > len(cleaned) * 0.1:
             return None
    return cleaned

def clean_sequence_legacy(raw_text):
    """【强力序列洗脱引擎】: 剔除空白与非 DNA 字符 (LEGACY MERGE)"""
    lines = raw_text.splitlines()
    clean_seq = []
    for line in lines:
        line = line.strip()
        if not line or line.startswith('>'): continue
        cleaned_line = re.sub(r'[^A-Za-z]', '', line).upper()
        clean_seq.append(cleaned_line)
    final_seq = "".join(clean_seq)
    if len(final_seq) > 0:
        valid_dna = set("ATCGN")
        invalid_chars = set(final_seq) - valid_dna
        if len(invalid_chars) > 0 and len(invalid_chars) > len(final_seq) * 0.1:
             return None
    return final_seq

def extract_sequences_from_fasta(raw_text, filename):
    # Determine if we should parse as multi-fasta (respecting headers)
    # or process identically to the legacy engine (forcing filename as ID).
    # Pasted sequences or files with more than 1 header should be parsed as multifasta.
    if filename == "pasted_sequences.fasta":
        lines = raw_text.splitlines()
        seqs = []
        current_id = None
        current_seq = []
        
        fallback_id = parse_clone_id(filename)

        for line in lines:
            line = line.strip()
            if not line:
                continue
            if line.startswith('>'):
                if current_seq:
                    c_seq = "".join(current_seq)
                    cleaned = clean_sequence_string(c_seq)
                    if cleaned:
                        seqs.append((current_id, cleaned))
                    current_seq = []
                
                header_id = line[1:].strip().split()[0] if len(line) > 1 else fallback_id
                header_id = re.sub(r'[^A-Za-z0-9_\-]', '_', header_id)
                if not header_id:
                    header_id = fallback_id
                current_id = header_id
            else:
                if current_id is None:
                    current_id = fallback_id
                current_seq.append(line)
                
        if current_seq:
            c_seq = "".join(current_seq)
            cleaned = clean_sequence_string(c_seq)
            if cleaned:
                seqs.append((current_id, cleaned))
                
        return seqs

    # Otherwise, legacy behavior: treat the whole file as one sequence named after the file.
    else:
        clean_seq = clean_sequence_legacy(raw_text)
        fallback_id = parse_clone_id(filename)
        if clean_seq:
            return [(fallback_id, clean_seq)]
        return []

def parse_clone_id(filename):
    """提取核心文件命名中最后的括号部分作为序列身份 ID"""
    matches = re.findall(r'\(([^)]+)\)', filename)
    if matches:
        return matches[-1].strip()
    return re.sub(r'\.(fasta|fa|seq)$', '', filename, flags=re.IGNORECASE)

def natural_sort_key(s):
    return [int(text) if text.isdigit() else text.lower() for text in re.split(r'(\d+)', str(s))]

def main():
    parser = argparse.ArgumentParser(
        description="模块 1: 序列解析定源、自然去重排序引擎",
        formatter_class=argparse.RawTextHelpFormatter, 
        epilog="使用示例:\n  python seq_parser.py -i ./raw_data -o ./processed_data"
    )
    parser.add_argument("-i", "--input", required=True, help="[必填] 原始测序文件目录")
    parser.add_argument("-o", "--output_dir", required=True, help="[必填] 输出目录")
    args = parser.parse_args()

    input_dir = Path(args.input)
    output_dir = Path(args.output_dir)
    
    if not input_dir.exists():
        logger.error(f"[致命错误] 缺乏指定的原始数据目录: {input_dir}"); sys.exit(1)
    output_dir.mkdir(parents=True, exist_ok=True)

    fasta_output = output_dir / "total_sequence.fa"
    csv_output = output_dir / "seq_mapping_report.csv"

    file_clusters = {}
    target_exts = {'.fasta', '.fa', '.seq'}
    for file_path in input_dir.rglob("*"):
        if file_path.is_file() and file_path.suffix.lower() in target_exts:
            base_name = file_path.stem 
            if base_name not in file_clusters: file_clusters[base_name] = []
            file_clusters[base_name].append(file_path)

    if not file_clusters:
        logger.warning(f"    [!] 未找到任何有效的多边测序序列数据文件。")
        sys.exit(0)

    final_sequences = {}
    conflict_count = 0

    for base_name, files in file_clusters.items():
        files.sort(key=lambda p: 0 if p.suffix.lower() in ['.fasta', '.fa'] else 1)
        best_file = files[0]
        clone_id = parse_clone_id(best_file.name)
        
        try:
            with open(best_file, 'r', encoding='utf-8') as f: 
                extracted = extract_sequences_from_fasta(f.read(), best_file.name)
            
            for seq_id, clean_seq in extracted:
                if not clean_seq: continue
                    
                clone_id = seq_id
                original_clone_id = clone_id
                suffix_num = 2
                while clone_id in final_sequences:
                    clone_id = f"{original_clone_id}_{suffix_num}"
                    suffix_num += 1
                    conflict_count += 1
                    
                final_sequences[clone_id] = (clean_seq, best_file.name)
        except Exception as e:
            logger.error(f"    [!] 系统异常 -> 忽略 {best_file.name}: {e}")

    try:
        sorted_sequences = sorted(final_sequences.items(), key=lambda item: natural_sort_key(item[0]))
        with open(fasta_output, 'w', encoding='utf-8') as fa_file, open(csv_output, 'w', encoding='utf-8', newline='') as csv_file:
            writer = csv.writer(csv_file)
            writer.writerow(["No", "Name", "Original_File", "Seq_Length"])
            for idx, (c_id, (seq, orig_file)) in enumerate(sorted_sequences, start=1):
                fa_file.write(f">{c_id}\n{seq}\n")
                writer.writerow([f"{idx:06d}", c_id, orig_file, len(seq)])
                
        logger.info(f"    [√] 共 {len(sorted_sequences)} 条纯净数据完成整合，并规避重名危机 {conflict_count} 起。")
    except Exception as e:
        logger.error(f"[致命错误] FASTA 大组装落盘期出现断裂: {e}")

if __name__ == "__main__":
    main()
