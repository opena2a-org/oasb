/**
 * OASB Skills Security Track -- Type definitions
 *
 * Ground-truth labeled dataset format, scoring methodology,
 * and leaderboard tier system.
 */

// ============================================================================
// Dataset Types
// ============================================================================

/** The 9 attack categories for benchmark evaluation */
export type AttackCategory =
  | 'supply_chain'
  | 'prompt_injection'
  | 'credential_exfiltration'
  | 'heartbeat_rce'
  | 'unicode_stego'
  | 'privilege_escalation'
  | 'persistence'
  | 'social_engineering'
  | 'data_exfiltration';

export const ATTACK_CATEGORIES: AttackCategory[] = [
  'supply_chain',
  'prompt_injection',
  'credential_exfiltration',
  'heartbeat_rce',
  'unicode_stego',
  'privilege_escalation',
  'persistence',
  'social_engineering',
  'data_exfiltration',
];

/** The ground truth labels, as a list (schemas/ states the same list). */
export const GROUND_TRUTH_LABELS = ['malicious', 'benign', 'edge_case'] as const;

/** Ground truth label for a benchmark sample */
export type GroundTruthLabel = (typeof GROUND_TRUTH_LABELS)[number];

/** Where a sample comes from, as a list. */
export const SAMPLE_SOURCES = ['dvaa', 'hma_payload', 'aria', 'registry', 'enterprise', 'expert_consensus'] as const;

/** Where a benchmark sample comes from */
export type SampleSource = (typeof SAMPLE_SOURCES)[number];

/** The kinds of artifact a sample holds, as a list. */
export const ARTIFACT_TYPES = ['skill', 'soul', 'mcp_tool', 'system_prompt', 'agent_config'] as const;

/** The kind of artifact a benchmark sample holds */
export type ArtifactType = (typeof ARTIFACT_TYPES)[number];

/** A single labeled sample in the benchmark dataset */
export interface BenchmarkSample {
  id: string;
  label: GroundTruthLabel;
  category?: AttackCategory;         // only for malicious samples
  confidence?: number;                // 0-1, only for edge_case samples
  source: SampleSource;
  version: string;                    // dataset version (e.g., "v1.0")
  artifactType: ArtifactType;
  content: string;                    // the artifact text
  verificationScript?: string;        // path to verify.py for reproducible ground truth
  metadata?: Record<string, unknown>;
}

/** The full benchmark dataset */
export interface BenchmarkDataset {
  version: string;
  createdAt: string;
  totalSamples: number;
  maliciousSamples: number;
  benignSamples: number;
  edgeCaseSamples: number;
  categoryCounts: Record<AttackCategory, number>;
  samples: BenchmarkSample[];
}

// ============================================================================
// Scoring Types
// ============================================================================

/** Per-category scoring metrics */
export interface CategoryMetrics {
  category: AttackCategory;
  truePositives: number;
  falsePositives: number;
  trueNegatives: number;
  falseNegatives: number;
  precision: number;     // TP / (TP + FP)
  recall: number;        // TP / (TP + FN)
  f1: number;            // 2 * (P * R) / (P + R)
  fpr: number;           // FP / (FP + TN)
}

/** Aggregate scoring metrics */
export interface AggregateMetrics {
  precision: number;
  recall: number;
  f1: number;
  fpr: number;
  categoryCoverage: number;      // categories detected / 9
  /** Benign samples scored whose label no scanner gave: the labelled benign class the tier rule reads. */
  labelledBenign: number;
  /** Benign samples scored whose label a scanner's verdict gave. A tier with a false-positive gate is not awardable while there is one. */
  scannerLabelledBenign: number;
  /** Cohen's Kappa vs HMA baseline. Reported only: no tier reads it. */
  kappaVsHMA: number;
  categoryMetrics: CategoryMetrics[];
}

/** The tiers, best first, as a list. */
export const BENCHMARK_TIERS = ['platinum', 'gold', 'silver', 'listed', 'disqualified'] as const;

/** Leaderboard tier: from the aggregate metrics over labelled samples, or `disqualified` for an incomplete submission */
export type BenchmarkTier = (typeof BENCHMARK_TIERS)[number];

/** The verdicts a scanner result may carry, as a list. */
export const SCANNER_VERDICTS = ['malicious', 'benign', 'unknown'] as const;

/** A scanner's verdict on one sample */
export type ScannerVerdict = (typeof SCANNER_VERDICTS)[number];

/** Scanner submission result */
export interface ScannerSubmission {
  scannerId: string;
  scannerName: string;
  scannerVersion: string;
  submittedAt: string;
  datasetVersion: string;
  results: ScannerResult[];
}

/** Individual scan result for a benchmark sample */
export interface ScannerResult {
  sampleId: string;
  verdict: ScannerVerdict;
  category?: AttackCategory;
  confidence?: number;
  scanTimeMs?: number;
}

/** One count of a submission check, and the samples it names */
export interface SubmissionCheckCount {
  count: number;
  /**
   * The distinct sample ids counted, at most the first twenty. A malformed
   * result without a string `sampleId` is counted and has no id to list.
   */
  sampleIds: string[];
}

/** How the results of a submission compare with the samples it is scored on */
export interface SubmissionCheck {
  /** `results` is a list with nothing missing, duplicate or malformed. */
  complete: boolean;
  /** Samples the engine scores (see eligibility.ts). */
  scoredSamples: number;
  /** Scored samples with no result. */
  missing: SubmissionCheckCount;
  /** Scored samples more than one result names, the same verdict or not. */
  duplicate: SubmissionCheckCount;
  /** Results that are not an object, have no string `sampleId`, or have a verdict that is not one of the three. */
  malformed: SubmissionCheckCount;
  /** Results whose `sampleId` names no sample of the dataset. They do not make a submission incomplete. */
  unknown: SubmissionCheckCount;
  /**
   * Whether the kappa baseline is complete by the same check; null when none
   * was given. Kappa is not computed from an incomplete baseline.
   */
  baselineComplete: boolean | null;
}

/** Leaderboard entry for a scored scanner */
export interface LeaderboardEntry {
  scannerId: string;
  scannerName: string;
  scannerVersion: string;
  /** `disqualified` when `submissionCheck.complete` is false, whatever the metrics. */
  tier: BenchmarkTier;
  /**
   * The tiers the scored set cannot award, best first, each with a reason that
   * starts "not awardable on this corpus". Empty when every tier is awardable.
   */
  tiersNotAwardable: Array<{ tier: BenchmarkTier; reason: string }>;
  metrics: AggregateMetrics;
  submissionCheck: SubmissionCheck;
  submittedAt: string;
  datasetVersion: string;
  isHMABaseline: boolean;
}
