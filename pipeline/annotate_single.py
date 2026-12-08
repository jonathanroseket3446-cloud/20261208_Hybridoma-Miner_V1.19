#!/usr/bin/env python3
import sys
import json
try:
    from abnumber import Chain
except ImportError:
    print(json.dumps({"error": "abnumber not installed"}))
    sys.exit(1)

def main():
    if len(sys.argv) < 3:
        pass
    seq = sys.argv[1]
    scheme = sys.argv[2] if len(sys.argv) > 2 else 'imgt'
    try:
        c = Chain(seq, scheme=scheme)
        res = {
            "FR1": c.fr1_seq or "",
            "CDR1": c.cdr1_seq or "",
            "FR2": c.fr2_seq or "",
            "CDR2": c.cdr2_seq or "",
            "FR3": c.fr3_seq or "",
            "CDR3": c.cdr3_seq or "",
            "FR4": c.fr4_seq or ""
        }
        print(json.dumps(res))
    except Exception as e:
        print(json.dumps({"error": str(e)}))

if __name__ == '__main__':
    main()
