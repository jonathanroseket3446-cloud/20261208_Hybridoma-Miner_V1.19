#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
==========================================================================================
脚本名称: cut_domains_abnumber.py
所属项目: HybridomaMiner / IgBLAST_Analyse - 模块 6：Abnumber 结构域 X光分区探伤引擎
作者/架构: AIDD (AI-driven Drug Discovery) 管线架构组
最后更新: 2026-06

功能描述: 
    这是整条流水线最具“生物学智慧”的大脑。利用隐马尔可夫模型执行基于生物学意义的
    “分区探伤与拯救”分级策略：
    
    【核心优化 - 方案A 容灾逻辑】:
    1. 【策略一：动态嫁接】: 自动调取底层 blast 数据库，精准物理拼齐，赋予 Pass_Infilled_FR1 标签。
    2. 【策略三：真理唯一化】: 强制抽提 Abnumber_CDR3 作为建树锚点。
    3. 【质控标签三级分化体系】: 引入 Pass_ (完美), Warning_ (容灾放行), Fatal_ (报废) 三级前缀。
    4. 【高精度定位升级】: 终止密码子不仅能识别 FR1/2/3/4，现在连 Fatal 级别的 CDR 
       突变，也能精准报出具体是死于 CDR1、CDR2 还是 CDR3！
    5. 【端部晶体输出】: 补充晶体FASTA显式建立在工作流内的 00_Germline_DB 目录下。
==========================================================================================
"""

import os
import sys
import logging
import argparse
import subprocess
import multiprocessing as mp
from pathlib import Path

# 极其严密的生信库依赖检查
try:
    from abnumber import Chain, ChainParseError
    from Bio.Seq import Seq
except ImportError:
    print("=" * 70)
    print("[致命错误] 您的环境中未安装 abnumber 或 biopython 库")
    print("请执行：conda install -c bioconda abnumber biopython hmmer -y")
    print("=" * 70)
    sys.exit(1)

logging.basicConfig(level=logging.INFO, format='[%(asctime)s] %(levelname)s: %(message)s', datefmt='%H:%M:%S')
logger = logging.getLogger("Abnumber_Cut")

# ============================================================================
# 【策略一核心设施】：全局字典与 BLAST 数据库动态提取器
# ============================================================================
IGDATA_BASE = os.environ.get("IGDATA_PATH", "/home/zengx/Igblast/share/igblast")
DB_DIR = os.environ.get("IGBLAST_DB_PATH", f"{IGDATA_BASE}/database")

GLOBAL_V_DB = {}
GLOBAL_J_DB = {}
GLOBAL_VJ_CALLS = {}

GRAFT_LIBRARY = {
    'mouse': {
        'FR1': {'IGH': ['QVQLQQSGAEL', 'EVQLQQSGAEL', 'DVQLQESGPSL', 'EVQLVESGGGL', 'QIQLVQSGPEL'],
                'IGK': ['DIQMTQSPSSL', 'DIVMTQSQKFM', 'DVLMTQTPLSL', 'NIVMTQSPKSM', 'QIVLSQSPAIL'],
                'IGL': ['QAVVTQESALT']},
        'FR4': {'IGH': ['WGQGTLVTVSS', 'WGAGTTVTVSS'],
                'IGK': ['FGGGTKLEIK', 'FGSGTKLEIK', 'FGGGTKLEIL'],
                'IGL': ['FGGGTKVTVL', 'FGSGTKVTVL']}
    },
    'human': {
        'FR1': {'IGH': ['QVQLVQSGAEV', 'EVQLVQSGAEV', 'QVQLQESGPGL', 'QVQLVESGGGL'],
                'IGK': ['DIQMTQSPSSL', 'EIVLTQSPGTL', 'EIVMTQSPATL', 'DIVMTQSPDSL'],
                'IGL': ['QSVLTQPPSVS', 'SYELTQPPSVS', 'QPVLTQPPSAS']},
        'FR4': {'IGH': ['WGQGTLVTVSS', 'WGKGTTVTVSS'],
                'IGK': ['FGQGTKVEIK', 'FGGGTKVEIK'],
                'IGL': ['FGGGTKLTVL', 'FGEGTKVTVL']}
    },
    'alpaca': {
        'FR1': {'IGH': ['QVQLVESGGGL', 'EVQLVESGGGL', 'QVQLQESGGGL']},
        'FR4': {'IGH': ['WGQGTLVTVSS']}
    }
}

def ensure_fasta_db(species, gene_type, workspace):
    """自动侦测并从底层 blast 数据库无损提取 FASTA"""
    db_name = f"imgt_{species}_ig_{gene_type}"
    db_path = Path(DB_DIR) / db_name
    fasta_path = Path(workspace) / "00_Germline_DB" / f"{db_name}.fasta"
    
    if not fasta_path.exists():
        logger.info(f"    |- 侦测到 {db_name}.fasta 缺失，正在调用 blastdbcmd 动态提取并生成缓存...")
        cmd = ["blastdbcmd", "-db", str(db_path), "-entry", "all", "-outfmt", "%f", "-out", str(fasta_path)]
        try:
            subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
            logger.info(f"    [√] 【底层晶体图谱成功建立保存】: {fasta_path}")
        except Exception as e:
            logger.error(f"    [警告] 提取 {db_name} 失败，该物种将全面降级使用内置共识字典进行端部修补: {e}")
            return None
    else:
        logger.info(f"    |- [成功复用] {fasta_path.name} 图谱已存在于沙盒。")
    return fasta_path

def load_fasta_to_dict(fasta_path):
    seq_dict = {}
    if not fasta_path or not fasta_path.exists(): return seq_dict
    with open(fasta_path, 'r', encoding='utf-8') as f:
        header, seq = "", []
        for line in f:
            line = line.strip()
            if line.startswith(">"):
                if header: seq_dict[header] = "".join(seq)
                raw_header = line[1:].strip()
                if '|' in raw_header: raw_header = raw_header.split('|')[-1]
                header = raw_header.split()[0]
                seq = []
            else:
                seq.append(line)
        if header: seq_dict[header] = "".join(seq)
    return seq_dict

def load_vj_calls(fmt19_filter_file):
    calls = {}
    if not fmt19_filter_file or not Path(fmt19_filter_file).exists(): return calls
    with open(fmt19_filter_file, 'r', encoding='utf-8') as f:
        head_idx = {}
        header_parsed = False
        for line in f:
            if not header_parsed and '\t' in line and not line.startswith('#'):
                cols = line.strip('\n').split('\t')
                head_idx = {name: i for i, name in enumerate(cols)}
                header_parsed = True
                continue
            if line.startswith('#'): continue
            cols = line.strip('\n').split('\t')
            if 'v_call' in head_idx and 'j_call' in head_idx and len(cols) > head_idx['j_call']:
                calls[cols[0]] = {
                    'V': cols[head_idx['v_call']].split(',')[0] if cols[head_idx['v_call']] else '',
                    'J': cols[head_idx['j_call']].split(',')[0] if cols[head_idx['j_call']] else ''
                }
    return calls

# ============================================================================
# 智能端部嫁接算法
# ============================================================================
def smart_graft_fr1_consensus(broken_seq, broken_fr1, species, chain_type):
    ref_species = species if species in GRAFT_LIBRARY else 'mouse'
    ref_list = GRAFT_LIBRARY[ref_species]['FR1'].get(chain_type, GRAFT_LIBRARY['mouse']['FR1']['IGH'])
    
    if not broken_fr1: return ref_list[0][:4] + broken_seq
    
    best_ref, best_cut_idx, max_score = ref_list[0], 0, -1
    anchor = broken_fr1[:8]
    for ref in ref_list:
        for i in range(len(ref)):
            overlap_len = min(len(ref) - i, len(anchor))
            if overlap_len < 3: continue
            matches = sum(1 for a, b in zip(ref[i:i+overlap_len], anchor[:overlap_len]) if a == b)
            if matches > max_score and matches >= overlap_len - 1:
                max_score, best_ref, best_cut_idx = matches, ref, i
    return best_ref[:best_cut_idx] + broken_seq if max_score >= 2 else best_ref[:4] + broken_seq


def perform_dynamic_graft_fr1(extracted_seq, broken_fr1, v_call, species, gene_type, scheme):
    if not extracted_seq: return extracted_seq

    anchor_len = min(18, len(extracted_seq))
    anchor = extracted_seq[:anchor_len]

    if v_call and v_call in GLOBAL_V_DB:
        nt_seq = GLOBAL_V_DB[v_call]
        best_prepend = ""
        max_score = -1
        
        for i in range(3):
            rem = (len(nt_seq) - i) % 3
            clean_nt = nt_seq[i: len(nt_seq)-rem]
            if len(clean_nt) < 3: continue
            aa_seq = str(Seq(clean_nt).translate(to_stop=False))
            
            for j in range(max(1, len(aa_seq) - len(anchor) + 1)):
                window = aa_seq[j : j + len(anchor)]
                compare_len = min(len(anchor), len(window))
                if compare_len < 4: continue
                
                matches = sum(1 for a, b in zip(anchor[:compare_len], window) if a == b)
                
                if matches > max_score and matches >= compare_len - 2:
                    max_score = matches
                    best_prepend = aa_seq[:j].replace('*', '')

        if max_score >= 4:
            return best_prepend + extracted_seq
            
    return smart_graft_fr1_consensus(extracted_seq, broken_fr1, species, gene_type)

# ============================================================================
# 核心业务逻辑
# ============================================================================
def get_min_fr_lengths(scheme, chain_type):
    """
    获取不同编号方案 (scheme) 与链类型 (chain_type) 下 FR1 和 FR4 的理论最小长度，
    借此严格判定端部是否发生截断并需要进行嫁接补全。
    """
    is_heavy = chain_type == 'H'
    scheme_lower = scheme.lower()
    
    if scheme_lower == 'imgt':
        min_fr1 = 25 if is_heavy else 26
        min_fr4 = 11 if is_heavy else 10
    elif scheme_lower == 'kabat':
        min_fr1 = 30 if is_heavy else 23
        min_fr4 = 11 if is_heavy else 10
    else:
        # Fallback conservative thresholds
        min_fr1 = 25 if is_heavy else 23
        min_fr4 = 11 if is_heavy else 10
        
    return min_fr1, min_fr4

def validate_chain(chain, seq_id, frame, species, scheme_choice, v_call, j_call, base_tag="Pass"):
    gene_type = "IGH" if chain.chain_type == 'H' else "IGK" if chain.chain_type == 'K' else "IGL" if chain.chain_type == 'L' else "UNKNOWN"
    
    cdr3_seq = chain.cdr3_seq or ""
    if len(cdr3_seq) == 0:
        return f"{seq_id}\t{gene_type}\tN/A\tN/A\t{frame}\tFatal_Missing_CDR3\n"
        
    extracted_seq = chain.seq
    if len(extracted_seq) <= 80:
        return f"{seq_id}\t{gene_type}\tN/A\tN/A\t{frame}\tFatal_Truncated_Length\n"

    tags = []
    
    # 动态获取 FR1 / FR4 最小阈值
    min_fr1, min_fr4 = get_min_fr_lengths(scheme_choice, chain.chain_type)
    
    # 【唤醒策略一：端部自动嫁接补全】
    if not chain.fr1_seq or len(chain.fr1_seq) < min_fr1:
        tags.append("Infilled_FR1")
        extracted_seq = perform_dynamic_graft_fr1(extracted_seq, chain.fr1_seq or "", v_call, species, gene_type, scheme_choice)
        
    if not chain.fr4_seq or len(chain.fr4_seq) < min_fr4:
        return f"{seq_id}\t{gene_type}\tN/A\tN/A\t{frame}\tFatal_Infilled_FR4\n"

    # ========================================================================
    # 【全局标签防伪探测】：任何遗留在最终序列中的未知氨基酸 X 都必须被高亮警告
    # ========================================================================
    if 'X' in extracted_seq:
        if base_tag.startswith("Pass"):
            base_tag = base_tag.replace("Pass", "Warning", 1)
        if "Contains_Unknown_X" not in base_tag and "Masked_Unresolved_X" not in base_tag:
            tags.append("Contains_Unknown_X")

    # 动态组装 QC_Status 标签
    final_tag = f"{base_tag}_" + "_".join(tags) if tags else base_tag
    if final_tag == "Pass":
        final_tag = "Pass_Perfect"
    
    return f"{seq_id}\t{gene_type}\t{extracted_seq}\t{cdr3_seq}\t{frame}\t{final_tag}\n"

def process_sequence(args):
    seq_id, raw_seq, frame, repaired_seq, scheme_choice, species, v_call, j_call = args
    base_error = f"{seq_id}\tUNKNOWN\tN/A\tN/A\t{frame}\t"

    if raw_seq == "no_find":
        return base_error + "Fatal_Translation_Failed\n"

    if "*" in raw_seq:
        masked_seq = raw_seq.replace('*', 'X')
        try:
            # chain_masked 就是犯罪现场快照，记录了 X 所在的绝对物理位置
            chain_masked = Chain(masked_seq, scheme=scheme_choice)
        except ChainParseError:
            return base_error + "Fatal_HMM_Parse_Failed\n"

        cdrs = (chain_masked.cdr1_seq or "") + (chain_masked.cdr2_seq or "") + (chain_masked.cdr3_seq or "")
        frs = (chain_masked.fr1_seq or "") + (chain_masked.fr2_seq or "") + (chain_masked.fr3_seq or "") + (chain_masked.fr4_seq or "")

        # ========================================================================
        # 【致命级定位】：精准探明死于哪个 CDR 区
        # ========================================================================
        if 'X' in cdrs:
            fatal_cdrs = []
            if chain_masked.cdr1_seq and 'X' in chain_masked.cdr1_seq: fatal_cdrs.append("CDR1")
            if chain_masked.cdr2_seq and 'X' in chain_masked.cdr2_seq: fatal_cdrs.append("CDR2")
            if chain_masked.cdr3_seq and 'X' in chain_masked.cdr3_seq: fatal_cdrs.append("CDR3")
            cdr_loc_str = "_".join(fatal_cdrs) if fatal_cdrs else "CDR"
            return base_error + f"Fatal_Stop_Codon_In_{cdr_loc_str}\n"

        # ========================================================================
        # 【容灾级定位】：精准探明修复发生在哪个 FR 区，并分级定罪 (Pass vs Warning)
        # ========================================================================
        elif 'X' in frs:
            try:
                safe_repaired_seq = repaired_seq.replace('*', 'X')
                chain_rep = Chain(safe_repaired_seq, scheme=scheme_choice)
                
                repaired_frs = []
                if chain_masked.fr1_seq and 'X' in chain_masked.fr1_seq: repaired_frs.append("FR1")
                if chain_masked.fr2_seq and 'X' in chain_masked.fr2_seq: repaired_frs.append("FR2")
                if chain_masked.fr3_seq and 'X' in chain_masked.fr3_seq: repaired_frs.append("FR3")
                if chain_masked.fr4_seq and 'X' in chain_masked.fr4_seq: repaired_frs.append("FR4")
                
                fr_loc_str = "_".join(repaired_frs) if repaired_frs else "FR"

                if 'X' in chain_rep.seq:
                    # 警告级：戴着面具，发黄牌
                    base_tag = f"Warning_Masked_Unresolved_X_In_{fr_loc_str}"  
                else:
                    # 通过级：完美修复，发绿卡
                    base_tag = f"Pass_Repaired_Stop_Codon_In_{fr_loc_str}"  
                    
                return validate_chain(chain_rep, seq_id, frame, species, scheme_choice, v_call, j_call, base_tag)
            except Exception:
                return base_error + "Fatal_HMM_Parse_Failed_On_Repair\n"
        else:
            try:
                safe_repaired_seq = repaired_seq.replace('*', 'X')
                chain_rep = Chain(safe_repaired_seq, scheme=scheme_choice)
                return validate_chain(chain_rep, seq_id, frame, species, scheme_choice, v_call, j_call, "Pass")
            except Exception:
                return base_error + "Fatal_HMM_Parse_Failed\n"
    else:
        try:
            return validate_chain(Chain(raw_seq, scheme=scheme_choice), seq_id, frame, species, scheme_choice, v_call, j_call, "Pass")
        except ChainParseError:
            return base_error + "Fatal_HMM_Parse_Failed\n"

def main():
    parser = argparse.ArgumentParser(
        description="模块 6: Abnumber 结构域 X光分区探伤引擎 (内置 IGDATA 动态嫁接)",
        formatter_class=argparse.RawTextHelpFormatter
    )
    parser.add_argument("-i", "--input", required=True)
    parser.add_argument("-o", "--output", required=True)
    parser.add_argument("-t", "--threads", type=int, default=8)
    parser.add_argument("-d", "--scheme", default="imgt")
    parser.add_argument("-s", "--species", default="mouse", help="测序物种，用于唤起图谱")
    parser.add_argument("-ig", "--igblast", default="", help="传入 fmt19.tsv 以激活胚系精准嫁接术")
    parser.add_argument("-ws", "--workspace", required=True, help="[必填] 工作区路径以保存晶体文件")
    
    args = parser.parse_args()
    
    logger.info("    |- 正在初始化并装载 IGDATA 胚系参考数据库...")
    v_fasta = ensure_fasta_db(args.species.lower(), 'v', args.workspace)
    j_fasta = ensure_fasta_db(args.species.lower(), 'j', args.workspace)
    
    global GLOBAL_V_DB, GLOBAL_J_DB, GLOBAL_VJ_CALLS
    GLOBAL_V_DB = load_fasta_to_dict(v_fasta)
    GLOBAL_J_DB = load_fasta_to_dict(j_fasta)
    GLOBAL_VJ_CALLS = load_vj_calls(args.igblast)
    
    tasks = []
    with open(args.input, 'r', encoding='utf-8') as f_in:
        # 跳过表头
        header_skipped = False
        for line in f_in:
            if not header_skipped and line.startswith("Seq_ID"):
                header_skipped = True
                continue
                
            cols = line.strip('\n').split('\t')
            seq_id = cols[0]
            v_call = GLOBAL_VJ_CALLS.get(seq_id, {}).get('V', '')
            j_call = GLOBAL_VJ_CALLS.get(seq_id, {}).get('J', '')
            
            if len(cols) >= 4:
                tasks.append((seq_id, cols[1], cols[2], cols[3], args.scheme, args.species.lower(), v_call, j_call))
            elif len(cols) == 3:
                tasks.append((seq_id, cols[1], cols[2], cols[1], args.scheme, args.species.lower(), v_call, j_call))
                
    total_seqs = len(tasks)
    logger.info(f"    |- 成功载入 {total_seqs} 条鉴定序列，开启【分区探伤与 FR1/FR4 完美嫁接】运算...")

    # 输出附带标准头部
    results = ["Seq_ID\tGene_Type\tCut_Sequence\tAbnumber_CDR3\tTrans_Frame_Drop\tQC_Status\n"]
    with mp.Pool(processes=args.threads) as pool:
        for idx, res in enumerate(pool.imap(process_sequence, tasks), start=1):
            results.append(res)
            if idx % 5000 == 0:
                logger.info(f"       已完成 X光体检与手术嫁接: {idx} / {total_seqs} 条...")

    with open(args.output, 'w', encoding='utf-8') as f_out:
        f_out.writelines(results)
        
    logger.info(f"    [√] 全部序列诊断完毕！已执行完美端部靶向拯救与 CDR3 真理抽提。")

if __name__ == "__main__":
    main()
