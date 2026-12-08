#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
==========================================================================================
脚本名称: main_pipeline.py
所属项目: HybridomaMiner / IgBLAST_Analyse 工业级生信流水线
作者/架构: AIDD 管线架构组
最后更新: 2026-06

核心职责: [模块 0 - 总控大脑 (纯 Python 终极版)] 
功能描述:
    所有生信流的核心起步节点。负责安全沙盒的构建、调度、防崩监控。
==========================================================================================
"""

import sys
import logging
import argparse
import subprocess
import pandas as pd
from pathlib import Path
from datetime import datetime

class ColoredFormatter(logging.Formatter):
    GREEN = '\033[92m'
    RED = '\033[91m'
    YELLOW = '\033[93m'
    RESET = '\033[0m'
    
    def format(self, record):
        if record.levelno == logging.INFO:
            record.msg = f"{self.GREEN}{record.msg}{self.RESET}"
        elif record.levelno == logging.WARNING:
            record.msg = f"{self.YELLOW}{record.msg}{self.RESET}"
        elif record.levelno >= logging.ERROR:
            record.msg = f"{self.RED}{record.msg}{self.RESET}"
        return super().format(record)

logger = logging.getLogger("MAIN_PIPELINE")
logger.setLevel(logging.INFO)
ch = logging.StreamHandler(sys.stdout)
ch.setFormatter(ColoredFormatter('[%(asctime)s] %(message)s', datefmt='%H:%M:%S'))
logger.addHandler(ch)

def run_cmd(cmd_list, cwd=None):
    cmd_str = " ".join([str(x) for x in cmd_list])
    logger.info(f"    [执行底层命令] 👉  {cmd_str}")
    try:
        subprocess.run([sys.executable] + [str(x) for x in cmd_list], check=True, cwd=cwd)
    except subprocess.CalledProcessError:
        logger.error(f"[高度危险: 流水线级联雪崩保护机制已启动]")
        logger.error(f"报错命令: {cmd_str}")
        logger.error("请紧紧向屏幕上方翻阅寻找红色抛出的底层 Stacktrace 报错以定位生物学组件异常。")
        sys.exit(1)
    except FileNotFoundError:
        logger.error(f"[致命错误] 无法找到 Python 解释器或对应脚本: {cmd_list[0]}")
        sys.exit(1)

def main():
    parser = argparse.ArgumentParser(
        description="HybridomaMiner 序列高通量智能分析管线 (纯 Python 终极版)",
        formatter_class=argparse.RawTextHelpFormatter,
        epilog="使用示例:\n  python3 main_pipeline.py -s mouse -d imgt -i ./sequence/ -t 16"
    )
    parser.add_argument("-s", "--species", required=True, help="[必填] 测序物种 (如: human, mouse, alpaca)")
    parser.add_argument("-d", "--scheme", required=True, help="[必填] 结构域划分标准 (如: imgt, kabat)")
    parser.add_argument("-i", "--input", default="./sequence", help="[可选] 原始测序数据目录 (默认: ./sequence)")
    parser.add_argument("-t", "--threads", type=int, default=8, help="[可选] 并发计算核心数 (默认: 8)")
    args = parser.parse_args()

    start_time = datetime.now()
    timestamp = start_time.strftime("%Y%m%d_%H%M%S")
    script_dir = Path(__file__).parent.resolve() 
    workspace = Path.cwd() / f"Results_{args.species}_{args.scheme}_{timestamp}"
    
    dir_db    = workspace / "00_Germline_DB"
    dir_fasta = workspace / "01_Merged_FASTA"
    dir_igb   = workspace / "02_IgBLAST_Hit"
    dir_ext   = workspace / "03_Seq_Extract"
    dir_qc    = workspace / "04_QC_Filter"
    dir_final = workspace / "05_Final_Report"
    dir_phylo = workspace / "06_Phylogeny_Trees"
    dir_sum   = workspace / "07_Summary_Report"
    
    for d in [dir_db, dir_fasta, dir_igb, dir_ext, dir_qc, dir_final, dir_phylo, dir_sum]:
        d.mkdir(parents=True, exist_ok=True)

    logger.info("=" * 80)
    logger.info("   🚀 启动 HybridomaMiner 主控极简大分析管线 (纯 Python 终极重构版)")
    logger.info(f"   [目标拦截物种]: {args.species} | [空间划定体系]: {args.scheme} | [投入算力]: 并发表 {args.threads} 级线程")
    logger.info(f"   [当前时空沙盒]: {workspace}")
    logger.info("=" * 80)

    # [模块 1] 序列聚合与自然排序
    logger.info("\n>>> [模块 1] 初始化并启动 FASTA 优先序列采集聚合...")
    merged_fasta = dir_fasta / "total_sequence.fa"
    run_cmd([script_dir / "seq_parser.py", "-i", args.input, "-o", dir_fasta], cwd=workspace)

    # [模块 2] IgBLAST 双路解析
    logger.info("\n>>> [模块 2] 启动 IgBLAST 双路结构解析 C++ 引擎调度...")
    run_cmd([script_dir / "run_igblast_dual.py", "-i", merged_fasta, "-s", args.species, "-d", args.scheme, "-t", args.threads], cwd=dir_igb)
    fmt19_filter = list(dir_igb.glob(f"*{args.species}_{args.scheme}_fmt19_filter.tsv"))[0]

    # [模块 3] 核酸/氨基酸高维特征剥离
    logger.info("\n>>> [模块 3] 流式高维特征降维萃取启动...")
    nuc_txt = dir_ext / "Nucleotide.txt"
    aa_txt = dir_ext / "Aminoacid.txt"
    run_cmd([script_dir / "extract_nuc_aa.py", "-i", fmt19_filter, "-on", nuc_txt, "-oa", aa_txt], cwd=workspace)

    # [模块 4] 多读码框推理翻译
    logger.info("\n>>> [模块 4] 激活核糖体多读码框 (三相翻译) 模拟器...")
    trans_pool_txt = dir_ext / "Translated_Pool.txt"
    run_cmd([script_dir / "translate_frames.py", "-i", nuc_txt, "-o", trans_pool_txt], cwd=workspace)

    # [模块 5] 胚系投射修复与对齐校验
    logger.info("\n>>> [模块 5] 启动序列合规性探测与终止密码子靶向修复...")
    validated_aa_txt = dir_qc / "Validated_Aminoacid.txt"
    run_cmd([script_dir / "filter_valid_aa.py", "-i_trans", trans_pool_txt, "-i_aa", aa_txt, "-o", validated_aa_txt], cwd=workspace)

    # [模块 6] Abnumber 结构域 X 光切割与分级评级
    logger.info("\n>>> [模块 6] 激活隐马尔可夫模型 (HMM) 进行 X 光透视、分级与动态端部断层嫁接...")
    cut_output_txt = dir_qc / "merged_output_filter_cut.txt"
    run_cmd([script_dir / "cut_domains_abnumber.py", "-i", validated_aa_txt, "-s", args.species, "-d", args.scheme, "-t", args.threads, "-o", cut_output_txt, "-ig", fmt19_filter, "-ws", workspace], cwd=workspace)

    # [模块 7] 数据大表缝合与提纯去重
    logger.info("\n>>> [模块 7] 数据三联安全缝合、基于特征锚点的降维去重与定制 Summary 分发...")
    final_excel = dir_final / "Final_Report.xlsx"
    dedup_excel = dir_final / "Final_Deduplicated_Summary.xlsx"
    combined_summary = dir_sum / "Combined_Summary_Report.xlsx"
    run_cmd([script_dir / "merge_and_dedup.py", "-i_igblast", fmt19_filter, "-i_val", validated_aa_txt, "-i_cut", cut_output_txt, "-o_final", final_excel, "-o_dedup", dedup_excel, "-o_summary", combined_summary], cwd=workspace)

    # [模块 8] 全长 V-Region 系统发生树生成 (基于所有非 Fatal 序列)
    logger.info("\n>>> [模块 8] 启动大规模 MSA 系统发生进化拓扑树建构 (使用所有活体全景序列源)...")
    run_cmd([script_dir / "build_phylogeny.py", "-i", final_excel, "-o_dir", dir_phylo, "-t", "90.0"], cwd=workspace)

    # [模块 9] 真理 CDR3 系统发生树
    logger.info("\n>>> [模块 9] 独立提取黄金特异性序列区段 (CDR3)，执行系统发生二次演算...")
    cdr3_excel = dir_final / "Final_CDR3_Only.xlsx"
    try:
        df = pd.read_excel(final_excel)
        valid_df = df[~df['QC_Status'].astype(str).str.startswith('Fatal')].copy()
        
        if 'Abnumber_CDR3' in valid_df.columns:
            valid_df.loc[:, 'Cut_Sequence'] = valid_df['Abnumber_CDR3'].astype(str).str.strip()
            valid_df = valid_df[~valid_df['Cut_Sequence'].str.lower().isin(['nan', 'none', 'n/a', 'null', ''])]
            valid_df = valid_df[valid_df['Cut_Sequence'].str.len() > 3]
            
            if len(valid_df) >= 2:
                valid_df.to_excel(cdr3_excel, index=False)
                run_cmd([script_dir / "build_phylogeny.py", "-i", cdr3_excel, "-o_dir", dir_phylo, "-t", "90.0"], cwd=workspace)
            else:
                logger.warning("    [!] 独立可用的高质量 CDR3 少于 2 条，聚类树无法建立。")
        else:
            logger.warning("    [!] 汇总表中未发现 'Abnumber_CDR3' 列，跳过模块 9。")
    except Exception as e:
        logger.error(f"   [警告] 模块 9 遭到挫折: {e}")

    # [模块 10] 生成实验说明文档与结果归档
    logger.info("\n>>> [模块 10] 自动化出版级说明文档与实验报告生成...")
    summary_doc = dir_sum / "Summary_Analysis_Report.docx"
    run_cmd([script_dir / "generate_word_report.py", "-i_final", final_excel, "-i_dedup", dedup_excel, "-o_doc", summary_doc], cwd=workspace)

    end_time = datetime.now()
    duration = end_time - start_time
    logger.info("\n" + "=" * 80)
    logger.info("   🎉 [主控任务圆满卸载] 严选分析圆满闭关交付！所有的表格细节已打磨入库！")
    logger.info(f"   [全过程总执行耗算时间]: {duration}")
    logger.info(f"   [所有的顶级图表均完美封存至沙盒]: {workspace}")
    logger.info("=" * 80)

if __name__ == "__main__":
    main()
