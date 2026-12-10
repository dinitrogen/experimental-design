import { Timestamp } from '@angular/fire/firestore';

/** Section keys that map to report-builder stepper steps (excludes prompt) */
export const REPORT_SECTION_KEYS = [
  'problemHypothesis',
  'variables',
  'materialsProcedure',
  'observations',
  'dataTable',
  'graph',
  'statistics',
  'errors',
  'cer',
  'applications',
] as const;

export type ReportSectionKey = typeof REPORT_SECTION_KEYS[number];

export const REPORT_SECTION_LABELS: Record<ReportSectionKey, string> = {
  problemHypothesis: 'Problem & Hypothesis',
  variables: 'Variables',
  materialsProcedure: 'Materials & Procedure',
  observations: 'Observations',
  dataTable: 'Data Table',
  graph: 'Graph',
  statistics: 'Statistics',
  errors: 'Experimental Errors',
  cer: 'CER Analysis',
  applications: 'Applications & Improvements',
};

function hasText(value: string | null | undefined): boolean {
  return !!value?.trim();
}

function isCerFilled(cer: CerSection | null | undefined): boolean {
  return hasText(cer?.claim) && hasText(cer?.evidence) && hasText(cer?.reasoning);
}

/** Labels of report sections that look empty. Used as a pre-submit warning, not a hard block. */
export function getMissingReportSections(sub: ReportSubmission): string[] {
  const filled: Record<ReportSectionKey, boolean> = {
    problemHypothesis: hasText(sub.problemStatement) && hasText(sub.hypothesis),
    variables: hasText(sub.independentVar) && hasText(sub.dependentVar),
    materialsProcedure: hasText(sub.materials) && hasText(sub.procedure),
    observations: hasText(sub.qualitativeObsResults),
    dataTable: (sub.dataTable ?? []).some((row) =>
      [row.trial1, row.trial2, row.trial3, row.trial4, row.trial5].some((v) => v != null)
    ),
    graph: (sub.graphData?.points?.length ?? 0) > 0 || (sub.graphData?.bars?.length ?? 0) > 0,
    statistics: hasText(sub.statisticsNotes),
    errors: (sub.errors ?? []).some(
      (e) => hasText(e.description) || hasText(e.specificError) || hasText(e.resultImpact)
    ),
    cer:
      isCerFilled(sub.cerTrend) &&
      isCerFilled(sub.cerVariation) &&
      isCerFilled(sub.cerOutliers) &&
      isCerFilled(sub.cerConclusion),
    applications: hasText(sub.improvements) && hasText(sub.applications) && hasText(sub.futureExperiments),
  };
  return REPORT_SECTION_KEYS.filter((key) => !filled[key]).map((key) => REPORT_SECTION_LABELS[key]);
}

/** Lock entry for a report section in team mode */
export interface SectionLock {
  lockedByUid: string;
  lockedByName: string;
  lockedAt: Timestamp;
}

export interface ReportSubmission {
  id?: string;
  studentUid: string;
  studentDisplayName?: string;
  practiceEventId: string;
  status: 'draft' | 'submitted' | 'reviewed';

  // Section data
  problemStatement: string;
  hypothesis: string;
  independentVar: string;
  ivOperationalDef: string;
  dependentVar: string;
  dvOperationalDef: string;
  ivLevels: string[];
  controlledVars: string[];
  materials: string;
  procedure: string;
  numTrials: number;
  dataTableIvHeader: string;
  dataTableDvHeader: string;
  dataTable: DataTableEntry[];
  qualitativeObsSetup: string;
  qualitativeObsProcedure: string;
  qualitativeObsResults: string;
  graphUrl: string;
  graphData?: GraphData;
  statisticsNotes: string;
  errors: ExperimentalError[];
  cerTrend: CerSection;
  cerVariation: CerSection;
  cerOutliers: CerSection;
  cerConclusion: CerSection;
  cerConclusionHypothesisRestated: string;
  improvements: string;
  applications: string;
  futureExperiments: string;
  manualCalculations: ManualCalculations;
  timerRemaining?: number;

  // Team mode
  teamMemberUids?: string[];
  teamMemberNames?: string[];
  sectionLocks?: Record<string, SectionLock>;
  timerStartedAt?: number;
  timerDuration?: number;
  activeEditors?: Record<string, number>;
  aiDataGeneratedAt?: Timestamp;
  aiGenerationNotes?: string;

  // Meta
  sectionScores: SectionScores;
  sectionFeedback?: SectionFeedback;
  coachFeedback: string;
  score: number | null;
  isStateNational?: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  submittedAt: Timestamp | null;
  reviewedAt: Timestamp | null;
}

export interface DataTableEntry {
  ivValue: string;
  trial1: number | null;
  trial2: number | null;
  trial3: number | null;
  trial4: number | null;
  trial5: number | null;
  mean: number | null;
}

export interface ExperimentalError {
  type: 'random' | 'procedural' | 'systematic';
  description: string;
  specificError: string;
  resultImpact: string;
}

export interface CerSection {
  claim: string;
  evidence: string;
  reasoning: string;
}

export interface GraphPoint {
  x: number;
  y: number;
}

export interface BarPoint {
  label: string;
  y: number;
}

export interface GraphData {
  title: string;
  xAxisLabel: string;
  yAxisLabel: string;
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  points: GraphPoint[];
  bars?: BarPoint[];
  lobfStart: GraphPoint | null;
  lobfEnd: GraphPoint | null;
  chartType?: 'scatter' | 'bar';
}

export function isGraphData(value: unknown): value is GraphData {
  if (!value || typeof value !== 'object') return false;
  const graph = value as Record<string, unknown>;
  return (
    typeof graph['title'] === 'string' &&
    typeof graph['xAxisLabel'] === 'string' &&
    typeof graph['yAxisLabel'] === 'string' &&
    typeof graph['xMin'] === 'number' &&
    typeof graph['xMax'] === 'number' &&
    typeof graph['yMin'] === 'number' &&
    typeof graph['yMax'] === 'number' &&
    Array.isArray(graph['points']) &&
    (graph['points'] as unknown[]).every((point) => {
      if (!point || typeof point !== 'object') return false;
      const coordinates = point as Record<string, unknown>;
      return typeof coordinates['x'] === 'number' && typeof coordinates['y'] === 'number';
    })
  );
}

export interface SectionScores {
  problemStatement: number | null;
  hypothesis: number | null;
  variables: number | null;
  materials: number | null;
  procedureSetup: number | null;
  qualitativeObs: number | null;
  dataTable: number | null;
  graph: number | null;
  statistics: number | null;
  experimentalErrors: number | null;
  cer: number | null;
  conclusion: number | null;
  applicationsRecommendations: number | null;
}

export function createBlankSectionScores(): SectionScores {
  return {
    problemStatement: null,
    hypothesis: null,
    variables: null,
    materials: null,
    procedureSetup: null,
    qualitativeObs: null,
    dataTable: null,
    graph: null,
    statistics: null,
    experimentalErrors: null,
    cer: null,
    conclusion: null,
    applicationsRecommendations: null,
  };
}

export interface SectionFeedback {
  problemHypothesis: string;
  variables: string;
  materialsProcedure: string;
  dataTable: string;
  qualitativeObs: string;
  graph: string;
  statistics: string;
  experimentalErrors: string;
  cer: string;
  applicationsRecommendations: string;
}

export function createBlankSectionFeedback(): SectionFeedback {
  return {
    problemHypothesis: '',
    variables: '',
    materialsProcedure: '',
    dataTable: '',
    qualitativeObs: '',
    graph: '',
    statistics: '',
    experimentalErrors: '',
    cer: '',
    applicationsRecommendations: '',
  };
}

export interface ManualCalculations {
  /** Per-IV-level summary table: one row per IV level */
  summaryTable: StatsSummaryRow[];

  /** Example calculations (for one IV level) */
  exampleIvIndex: number;

  // Mean example: sum trial values / count
  meanValues: string[];
  meanCount: string;
  meanResult: string;

  // Median example: sorted trial values + result
  medianSorted: string[];
  medianResult: string;

  // Mode
  modeResult: string;

  // Range
  rangeMax: string;
  rangeMin: string;
  rangeResult: string;

  // Standard Deviation
  stddevMean: string;
  stddevRows: StdDevWorkRow[];
  stddevSum: string;
  stddevDivisor: string;
  stddevVariance: string;
  stddevResult: string;

  // Quartiles & IQR
  q1Result: string;
  q3Result: string;
  iqrQ3: string;
  iqrQ1: string;
  iqrResult: string;

  // Line of Best Fit (two-point rise/run)
  lobfX1: string;
  lobfY1: string;
  lobfX2: string;
  lobfY2: string;
  lobfSlope: string;
  lobfIntercept: string;
  lobfIntY: string;
  lobfIntM: string;
  lobfIntX: string;
}

export interface StatsSummaryRow {
  mean: string;
  median: string;
  mode: string;
  range: string;
  iqr: string;
  stddev: string;
  variance: string;
}

export interface StdDevWorkRow {
  value: string;
  deviation: string;
  squared: string;
}

export function createBlankManualCalcs(numRows: number, numTrials = 5): ManualCalculations {
  const blankSummaryRow = (): StatsSummaryRow => ({
    mean: '', median: '', mode: '', range: '', iqr: '', stddev: '', variance: '',
  });
  return {
    summaryTable: Array.from({ length: numRows }, blankSummaryRow),
    exampleIvIndex: 0,
    meanValues: Array(numTrials).fill(''),
    meanCount: '',
    meanResult: '',
    medianSorted: Array(numTrials).fill(''),
    medianResult: '',
    modeResult: '',
    rangeMax: '',
    rangeMin: '',
    rangeResult: '',
    stddevMean: '',
    stddevRows: Array.from({ length: numTrials }, () => ({ value: '', deviation: '', squared: '' })),
    stddevSum: '',
    stddevDivisor: '',
    stddevVariance: '',
    stddevResult: '',
    q1Result: '',
    q3Result: '',
    iqrQ3: '',
    iqrQ1: '',
    iqrResult: '',
    lobfX1: '',
    lobfY1: '',
    lobfX2: '',
    lobfY2: '',
    lobfSlope: '',
    lobfIntercept: '',
    lobfIntY: '',
    lobfIntM: '',
    lobfIntX: '',
  };
}

/** Returns a blank submission for a new report */
export function createBlankSubmission(
  studentUid: string,
  practiceEventId: string,
  studentDisplayName = '',
): Omit<ReportSubmission, 'id'> {
  const now = Timestamp.now();
  return {
    studentUid,
    studentDisplayName,
    practiceEventId,
    status: 'draft',
    problemStatement: '',
    hypothesis: '',
    independentVar: '',
    ivOperationalDef: '',
    dependentVar: '',
    dvOperationalDef: '',
    ivLevels: ['', '', ''],
    controlledVars: ['', '', ''],
    materials: '',
    procedure: '',
    numTrials: 3,
    dataTableIvHeader: '',
    dataTableDvHeader: '',
    dataTable: [
      {
        ivValue: '',
        trial1: null,
        trial2: null,
        trial3: null,
        trial4: null,
        trial5: null,
        mean: null,
      },
      {
        ivValue: '',
        trial1: null,
        trial2: null,
        trial3: null,
        trial4: null,
        trial5: null,
        mean: null,
      },
      {
        ivValue: '',
        trial1: null,
        trial2: null,
        trial3: null,
        trial4: null,
        trial5: null,
        mean: null,
      },
    ],
    qualitativeObsSetup: '',
    qualitativeObsProcedure: '',
    qualitativeObsResults: '',
    graphUrl: '',
    statisticsNotes: '',
    errors: [
      { type: 'random', description: '', specificError: '', resultImpact: '' },
      { type: 'procedural', description: '', specificError: '', resultImpact: '' },
    ],
    cerTrend: { claim: '', evidence: '', reasoning: '' },
    cerVariation: { claim: '', evidence: '', reasoning: '' },
    cerOutliers: { claim: '', evidence: '', reasoning: '' },
    cerConclusion: { claim: '', evidence: '', reasoning: '' },
    cerConclusionHypothesisRestated: '',
    improvements: '',
    applications: '',
    futureExperiments: '',
    manualCalculations: createBlankManualCalcs(3, 3),
    sectionScores: createBlankSectionScores(),
    coachFeedback: '',
    score: null,
    createdAt: now,
    updatedAt: now,
    submittedAt: null,
    reviewedAt: null,
  };
}

/** Returns a blank team submission shared by multiple members */
export function createBlankTeamSubmission(
  teamMemberUids: string[],
  practiceEventId: string,
  teamMemberNames?: string[],
): Omit<ReportSubmission, 'id'> {
  const displayName = teamMemberNames?.length ? teamMemberNames.join(', ') : '';
  const blank = createBlankSubmission('', practiceEventId, displayName);
  return { ...blank, teamMemberUids, teamMemberNames: teamMemberNames ?? [], sectionLocks: {} };
}
