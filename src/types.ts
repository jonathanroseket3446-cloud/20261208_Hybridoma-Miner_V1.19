export interface SequenceRecord {
  sequence_id: string;
  locus: string;
  stop_codon?: string;
  vj_in_frame?: string;
  v_frameshift?: string;
  productive: string;
  rev_comp?: string;
  complete_vdj?: string;
  v_call: string;
  d_call: string;
  j_call: string;
  sequence_alignment?: string;
  Matched_Frame_Seq?: string;
  Validated_AA?: string;
  Final_Sequence?: string;
  Abnumber_CDR3?: string;
  Translation_Frame?: string;
  cdr3_aa?: string;
  QC_Status: string;
  Clone_Count?: number;
  [key: string]: any;
}

export interface JobState {
  id: string;
  displayId?: string;
  status: "idle" | "running" | "completed" | "error";
  message: string;
  progress: number;
  startTime: number;
  species: string;
  scheme: string;
  logs: Array<{
    time: number;
    message: string;
    level: "info" | "warn" | "error";
  }>;
  results?: {
    summary: {
      totalFound: number;
      validAminoAcids: number;
      dereplicated: number;
      dedupStats: Array<{ v_call: string; count: number }>;
    };
    sequences: SequenceRecord[];
    pairedAntibodies?: {
      Antibody_Number: string;
      VH: string;
      VL: string;
      Duplicate_Count: number;
      Duplicate_Antibody_Numbers: string;
    }[];
  };
}

export interface JobSummary {
  id: string;
  displayId?: string;
  status: "idle" | "running" | "completed" | "error";
  startTime: number;
  species: string;
  scheme: string;
  totalFound: number;
}
