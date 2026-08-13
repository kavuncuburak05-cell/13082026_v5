export interface Agent {
  id: string;
  name: string;
  team: string;
  leader: string;
  period: string;
}

export interface KPIScore {
  code: string;
  name: string;
  rawValue: number;
  scaleScore: number;
  weight: number;
  weightedScore: number;
  trend: 'up' | 'down' | 'stable';
  status: 'excellent' | 'good' | 'average' | 'below' | 'critical';
}

export interface AgentScorecard {
  id: string;
  agent: Agent;
  kpiScores: KPIScore[];
  finalScore: number;
  performanceBand: string;
  basePremium: number;
  attendanceMultiplier: number;
  penaltyAmount: number;
  finalPremium: number;
  status: 'draft' | 'waiting_approval' | 'approved' | 'rejected' | 'data_issue';
  aiRiskFlag: boolean;
  aiSummary: string;
  dataQuality: 'complete' | 'partial' | 'missing';
}

export interface CalculationRun {
  id: string;
  period: string;
  triggeredBy: string;
  calculationDate: string;
  agentsCount: number;
  successCount: number;
  failedCount: number;
  status: 'completed' | 'failed' | 'running' | 'partial';
  version: string;
}

export interface ValidationIssue {
  id: string;
  issueType: string;
  agentName: string;
  source: string;
  field: string;
  currentValue: string;
  suggestedFix: string;
  severity: 'critical' | 'warning' | 'info';
}

export interface ImportSource {
  id: string;
  name: string;
  status: 'active' | 'pending' | 'error' | 'not_configured';
  lastUpdate: string;
  recordCount: number;
  errorCount: number;
}

export interface ImportLog {
  id: string;
  fileName: string;
  source: string;
  uploadDate: string;
  records: number;
  status: 'success' | 'partial' | 'failed';
  errors: number;
}

export interface ApprovalItem {
  id: string;
  agentName: string;
  team: string;
  finalScore: number;
  finalPremium: number;
  dataQuality: 'complete' | 'partial' | 'missing';
  aiSummary: string;
  status: 'waiting_approval' | 'approved' | 'rejected' | 'draft';
}

export interface AuditEntry {
  id: string;
  date: string;
  user: string;
  actionType: string;
  entity: string;
  oldValue: string;
  newValue: string;
  status: 'success' | 'failed' | 'pending';
  source: string;
  description: string;
}

export interface KPIDefinition {
  id: string;
  code: string;
  name: string;
  weight: number;
  active: boolean;
  teamType: string;
}

export interface ScaleConfig {
  id: string;
  kpiCode: string;
  minValue: number;
  maxValue: number;
  score: number;
  description: string;
}

export interface PremiumScale {
  id: string;
  minScore: number;
  maxScore: number;
  premiumAmount: number;
  bandName: string;
}

export interface AttendanceMultiplier {
  id: string;
  minRatio: number;
  maxRatio: number;
  multiplier: number;
}

export type Period = 'may_2026' | 'june_2026' | 'april_2026';
export type Team = 'all' | 'operation' | 'sales' | 'outbound' | 'customer_service';
export type StatusFilter = 'all' | 'draft' | 'waiting_approval' | 'approved' | 'rejected' | 'data_issue';
