#!/usr/bin/env python3
import sys
import os
import subprocess
import tempfile
from pathlib import Path

def main():
    if len(sys.argv) < 4:
        print("Usage: run_single_igblast.py <species> <scheme> <sequence>")
        sys.exit(1)

    species = sys.argv[1]
    scheme = sys.argv[2]
    sequence = sys.argv[3]

    IGDATA_BASE = os.environ.get("IGDATA_PATH", "/home/zengx/Igblast/share/igblast")
    DB_DIR = os.environ.get("IGBLAST_DB_PATH", f"{IGDATA_BASE}/database")
    AUX_DIR = f"{IGDATA_BASE}/optional_file"
    bin_path = os.environ.get("IGBLAST_BIN_PATH", "/home/zengx/Igblast/bin")
    
    if bin_path.endswith("igblastn"):
        igblast_bin = bin_path
    elif os.path.isdir(bin_path) or "/" in bin_path:
        igblast_bin = os.path.join(bin_path, "igblastn")
    else:
        igblast_bin = "igblastn"

    delineation = scheme
    organism_flag = "human" if species.lower() == "alpaca" else species

    # Create a temporary fasta
    with tempfile.NamedTemporaryFile(mode='w', suffix=".fa", delete=False) as tmp_fa:
        tmp_fa.write(">query\n" + sequence + "\n")
        tmp_fa_name = tmp_fa.name

    base_cmd = [
        igblast_bin, 
        "-germline_db_V", f"{DB_DIR}/imgt_{species}_ig_v", 
        "-germline_db_D", f"{DB_DIR}/imgt_{species}_ig_d", 
        "-germline_db_J", f"{DB_DIR}/imgt_{species}_ig_j", 
        "-auxiliary_data", f"{AUX_DIR}/{species}_gl.aux", 
        "-domain_system", delineation, 
        "-ig_seqtype", "Ig", 
        "-organism", organism_flag, 
        "-query", tmp_fa_name,
        "-outfmt", "3",
        "-show_translation"
    ]

    try: 
        env = os.environ.copy()
        env["IGDATA"] = IGDATA_BASE
        res = subprocess.run(base_cmd, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, env=env)
        print(res.stdout)
    except Exception as e:
        print(str(e))
    finally:
        os.remove(tmp_fa_name)

if __name__ == '__main__':
    main()
