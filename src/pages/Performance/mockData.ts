import type { AgentScorecard, CalculationRun, ValidationIssue, ImportSource, ImportLog, ApprovalItem, AuditEntry, KPIDefinition, ScaleConfig, PremiumScale, AttendanceMultiplier } from './types';

export const mockAgentScorecards: AgentScorecard[] = [
  {
    id: '1',
    agent: { id: 'a1', name: 'Ayse Demir', team: 'Operation', leader: 'Mehmet Yilmaz', period: 'May 2026' },
    kpiScores: [
      { code: 'MESAI', name: 'Mesai Uyum', rawValue: 96, scaleScore: 3.5, weight: 0.15, weightedScore: 0.525, trend: 'up', status: 'good' },
      { code: 'MOLA', name: 'Mola Uyum', rawValue: 100, scaleScore: 4.0, weight: 0.15, weightedScore: 0.60, trend: 'stable', status: 'excellent' },
      { code: 'KALITE', name: 'Gorusme Kalitesi', rawValue: 88, scaleScore: 3.0, weight: 0.10, weightedScore: 0.30, trend: 'down', status: 'average' },
      { code: 'TBO', name: 'Talep Basari Orani', rawValue: 97.6, scaleScore: 3.5, weight: 0.45, weightedScore: 1.575, trend: 'up', status: 'good' },
      { code: 'SL', name: 'Servis Seviyesi', rawValue: 83.14, scaleScore: 2.5, weight: 0.15, weightedScore: 0.325, trend: 'stable', status: 'average' },
    ],
    finalScore: 3.325,
    performanceBand: 'Good',
    basePremium: 100,
    attendanceMultiplier: 1.00,
    penaltyAmount: 0,
    finalPremium: 100,
    status: 'waiting_approval',
    aiRiskFlag: false,
    aiSummary: 'Agent performansi genel olarak iyi seviyede. TBO degeri yuksek, kalite puani gelistirilebilir.',
    dataQuality: 'complete',
  },
  {
    id: '2',
    agent: { id: 'a2', name: 'Emre Kaya', team: 'Operation', leader: 'Mehmet Yilmaz', period: 'May 2026' },
    kpiScores: [
      { code: 'MESAI', name: 'Mesai Uyum', rawValue: 92, scaleScore: 3.0, weight: 0.15, weightedScore: 0.45, trend: 'down', status: 'average' },
      { code: 'MOLA', name: 'Mola Uyum', rawValue: 95, scaleScore: 3.5, weight: 0.15, weightedScore: 0.525, trend: 'stable', status: 'good' },
      { code: 'KALITE', name: 'Gorusme Kalitesi', rawValue: 81, scaleScore: 2.0, weight: 0.10, weightedScore: 0.20, trend: 'down', status: 'below' },
      { code: 'TBO', name: 'Talep Basari Orani', rawValue: 91, scaleScore: 2.0, weight: 0.45, weightedScore: 0.90, trend: 'down', status: 'below' },
      { code: 'SL', name: 'Servis Seviyesi', rawValue: 78, scaleScore: 2.5, weight: 0.15, weightedScore: 0.325, trend: 'down', status: 'average' },
    ],
    finalScore: 2.4,
    performanceBand: 'Below Average',
    basePremium: 0,
    attendanceMultiplier: 0.90,
    penaltyAmount: 0,
    finalPremium: 0,
    status: 'data_issue',
    aiRiskFlag: true,
    aiSummary: 'Calisma gun carpani verisi eksik. TBO ve kalite puanlari dusuk, performans risk altinda.',
    dataQuality: 'partial',
  },
  {
    id: '3',
    agent: { id: 'a3', name: 'Selin Arslan', team: 'Sales', leader: 'Derya Sahin', period: 'May 2026' },
    kpiScores: [
      { code: 'MESAI', name: 'Mesai Uyum', rawValue: 100, scaleScore: 4.5, weight: 0.15, weightedScore: 0.675, trend: 'up', status: 'excellent' },
      { code: 'MOLA', name: 'Mola Uyum', rawValue: 98, scaleScore: 4.0, weight: 0.15, weightedScore: 0.60, trend: 'stable', status: 'excellent' },
      { code: 'KALITE', name: 'Gorusme Kalitesi', rawValue: 94, scaleScore: 4.5, weight: 0.10, weightedScore: 0.45, trend: 'up', status: 'excellent' },
      { code: 'TBO', name: 'Talep Basari Orani', rawValue: 101, scaleScore: 5.0, weight: 0.45, weightedScore: 2.25, trend: 'up', status: 'excellent' },
      { code: 'SL', name: 'Servis Seviyesi', rawValue: 91, scaleScore: 3.5, weight: 0.15, weightedScore: 0.475, trend: 'up', status: 'good' },
    ],
    finalScore: 4.45,
    performanceBand: 'Excellent',
    basePremium: 300,
    attendanceMultiplier: 1.00,
    penaltyAmount: 0,
    finalPremium: 300,
    status: 'approved',
    aiRiskFlag: false,
    aiSummary: 'En yuksek performans gosteren agent. Tum KPI alanlari hedef ustu. Prim hakedisi tam.',
    dataQuality: 'complete',
  },
  {
    id: '4',
    agent: { id: 'a4', name: 'Murat Celik', team: 'Outbound', leader: 'Derya Sahin', period: 'May 2026' },
    kpiScores: [
      { code: 'MESAI', name: 'Mesai Uyum', rawValue: 98, scaleScore: 4.0, weight: 0.15, weightedScore: 0.60, trend: 'stable', status: 'excellent' },
      { code: 'MOLA', name: 'Mola Uyum', rawValue: 100, scaleScore: 4.0, weight: 0.15, weightedScore: 0.60, trend: 'stable', status: 'excellent' },
      { code: 'KALITE', name: 'Gorusme Kalitesi', rawValue: 90, scaleScore: 3.5, weight: 0.10, weightedScore: 0.35, trend: 'up', status: 'good' },
      { code: 'TBO', name: 'Talep Basari Orani', rawValue: 96, scaleScore: 3.5, weight: 0.45, weightedScore: 1.575, trend: 'stable', status: 'good' },
      { code: 'SL', name: 'Servis Seviyesi', rawValue: 86, scaleScore: 3.0, weight: 0.15, weightedScore: 0.45, trend: 'up', status: 'average' },
    ],
    finalScore: 3.85,
    performanceBand: 'Good',
    basePremium: 200,
    attendanceMultiplier: 0.80,
    penaltyAmount: 25,
    finalPremium: 135,
    status: 'waiting_approval',
    aiRiskFlag: false,
    aiSummary: 'Performans iyi ancak devamsizlik carpani primi onemli olcude etkilemis. Ceza kesintisi de uygulanmis.',
    dataQuality: 'complete',
  },
  {
    id: '5',
    agent: { id: 'a5', name: 'Zeynep Koc', team: 'Customer Service', leader: 'Ahmet Can', period: 'May 2026' },
    kpiScores: [
      { code: 'MESAI', name: 'Mesai Uyum', rawValue: 89, scaleScore: 2.5, weight: 0.15, weightedScore: 0.375, trend: 'down', status: 'below' },
      { code: 'MOLA', name: 'Mola Uyum', rawValue: 90, scaleScore: 2.5, weight: 0.15, weightedScore: 0.375, trend: 'down', status: 'below' },
      { code: 'KALITE', name: 'Gorusme Kalitesi', rawValue: 76, scaleScore: 1.0, weight: 0.10, weightedScore: 0.10, trend: 'down', status: 'critical' },
      { code: 'TBO', name: 'Talep Basari Orani', rawValue: 88, scaleScore: 1.0, weight: 0.45, weightedScore: 0.45, trend: 'down', status: 'critical' },
      { code: 'SL', name: 'Servis Seviyesi', rawValue: 72, scaleScore: 1.0, weight: 0.15, weightedScore: 0.05, trend: 'down', status: 'critical' },
    ],
    finalScore: 1.35,
    performanceBand: 'Critical',
    basePremium: 0,
    attendanceMultiplier: 1.00,
    penaltyAmount: 0,
    finalPremium: 0,
    status: 'rejected',
    aiRiskFlag: true,
    aiSummary: 'Dusuk performans. Tum KPI alanlari hedef altinda. Acil gelisim plani gerekli. Kalite ve TBO en kritik alanlar.',
    dataQuality: 'complete',
  },
];

export const mockCalculationRuns: CalculationRun[] = [
  { id: 'CR-001', period: 'May 2026', triggeredBy: 'Mehmet Yilmaz', calculationDate: '2026-05-18 14:30', agentsCount: 5, successCount: 4, failedCount: 1, status: 'partial', version: 'v2.1' },
  { id: 'CR-002', period: 'April 2026', triggeredBy: 'System', calculationDate: '2026-04-20 09:00', agentsCount: 5, successCount: 5, failedCount: 0, status: 'completed', version: 'v2.0' },
  { id: 'CR-003', period: 'March 2026', triggeredBy: 'Derya Sahin', calculationDate: '2026-03-19 16:45', agentsCount: 5, successCount: 5, failedCount: 0, status: 'completed', version: 'v2.0' },
];

export const mockValidationIssues: ValidationIssue[] = [
  { id: 'V1', issueType: 'Missing Data', agentName: 'Emre Kaya', source: 'Attendance', field: 'working_days', currentValue: 'null', suggestedFix: 'Set to 22 (standard)', severity: 'critical' },
  { id: 'V2', issueType: 'Out of Range', agentName: 'Zeynep Koc', source: 'Quality', field: 'tbo_value', currentValue: '88', suggestedFix: 'Verify with QA team', severity: 'warning' },
  { id: 'V3', issueType: 'Duplicate Record', agentName: 'Ayse Demir', source: 'Break Data', field: 'mola_uyum', currentValue: '100 (2 records)', suggestedFix: 'Remove duplicate entry', severity: 'warning' },
  { id: 'V4', issueType: 'Missing Data', agentName: 'Emre Kaya', source: 'Shift Data', field: 'shift_adherence', currentValue: 'null', suggestedFix: 'Import from HR system', severity: 'critical' },
  { id: 'V5', issueType: 'Format Error', agentName: 'Murat Celik', source: 'Penalty', field: 'penalty_amount', currentValue: '25TL', suggestedFix: 'Remove currency suffix: 25', severity: 'info' },
];

export const mockImportSources: ImportSource[] = [
  { id: 'IS1', name: 'Quality Data', status: 'active', lastUpdate: '2026-05-18 09:00', recordCount: 5, errorCount: 0 },
  { id: 'IS2', name: 'Break & Shift Adherence', status: 'active', lastUpdate: '2026-05-18 08:30', recordCount: 5, errorCount: 1 },
  { id: 'IS3', name: 'TBO & SL Data', status: 'active', lastUpdate: '2026-05-17 17:00', recordCount: 5, errorCount: 0 },
  { id: 'IS4', name: 'Attendance / Leave Data', status: 'error', lastUpdate: '2026-05-16 10:00', recordCount: 3, errorCount: 2 },
  { id: 'IS5', name: 'Sales Performance Data', status: 'active', lastUpdate: '2026-05-18 07:00', recordCount: 2, errorCount: 0 },
  { id: 'IS6', name: 'Complaint / Penalty Data', status: 'pending', lastUpdate: '2026-05-15 14:30', recordCount: 1, errorCount: 0 },
];

export const mockImportLogs: ImportLog[] = [
  { id: 'IL1', fileName: 'quality_may_2026.xlsx', source: 'Quality Data', uploadDate: '2026-05-18 09:00', records: 5, status: 'success', errors: 0 },
  { id: 'IL2', fileName: 'shift_break_may.xlsx', source: 'Break & Shift', uploadDate: '2026-05-18 08:30', records: 5, status: 'partial', errors: 1 },
  { id: 'IL3', fileName: 'tbo_sl_report.csv', source: 'TBO & SL', uploadDate: '2026-05-17 17:00', records: 5, status: 'success', errors: 0 },
  { id: 'IL4', fileName: 'attendance_may.xlsx', source: 'Attendance', uploadDate: '2026-05-16 10:00', records: 3, status: 'failed', errors: 2 },
];

export const mockAuditLog: AuditEntry[] = [
  { id: 'AU1', date: '2026-05-18 14:35', user: 'Mehmet Yilmaz', actionType: 'Calculation Run', entity: 'CR-001', oldValue: '-', newValue: 'Partial (4/5)', status: 'success', source: 'System', description: 'Calculation run completed with 1 failure due to missing data' },
  { id: 'AU2', date: '2026-05-18 14:30', user: 'Mehmet Yilmaz', actionType: 'Validation Completed', entity: 'May 2026', oldValue: '-', newValue: '5 issues found', status: 'success', source: 'System', description: 'Data validation completed, 2 critical issues detected' },
  { id: 'AU3', date: '2026-05-18 09:00', user: 'System', actionType: 'Data Imported', entity: 'quality_may_2026.xlsx', oldValue: '-', newValue: '5 records', status: 'success', source: 'Upload', description: 'Quality data file imported successfully' },
  { id: 'AU4', date: '2026-05-17 16:00', user: 'Derya Sahin', actionType: 'Premium Approved', entity: 'Selin Arslan', oldValue: 'Waiting', newValue: 'Approved', status: 'success', source: 'Approval Center', description: 'Premium approved: 300 TL for May 2026' },
  { id: 'AU5', date: '2026-05-17 15:45', user: 'Ahmet Can', actionType: 'Premium Rejected', entity: 'Zeynep Koc', oldValue: 'Waiting', newValue: 'Rejected', status: 'success', source: 'Approval Center', description: 'Rejected: Performance below threshold, development plan required' },
  { id: 'AU6', date: '2026-05-16 10:00', user: 'System', actionType: 'Data Imported', entity: 'attendance_may.xlsx', oldValue: '-', newValue: 'Failed', status: 'failed', source: 'Upload', description: 'Import failed: 2 records have invalid date format' },
  { id: 'AU7', date: '2026-05-15 11:00', user: 'Admin', actionType: 'KPI Scale Updated', entity: 'TBO Scale', oldValue: 'v2.0', newValue: 'v2.1', status: 'success', source: 'Settings', description: 'TBO scale range updated: min 85 -> 88' },
  { id: 'AU8', date: '2026-05-14 09:30', user: 'System', actionType: 'Period Locked', entity: 'April 2026', oldValue: 'Open', newValue: 'Locked', status: 'success', source: 'System', description: 'April 2026 period locked after all approvals completed' },
];

export const mockKPIDefinitions: KPIDefinition[] = [
  { id: 'K1', code: 'MESAI', name: 'Mesai Uyum', weight: 15, active: true, teamType: 'All' },
  { id: 'K2', code: 'MOLA', name: 'Mola Uyum', weight: 15, active: true, teamType: 'All' },
  { id: 'K3', code: 'KALITE', name: 'Gorusme Kalitesi', weight: 10, active: true, teamType: 'All' },
  { id: 'K4', code: 'TBO', name: 'Talep Basari Orani', weight: 45, active: true, teamType: 'Operation' },
  { id: 'K5', code: 'SL', name: 'Servis Seviyesi', weight: 15, active: true, teamType: 'All' },
];

export const mockScaleConfigs: ScaleConfig[] = [
  { id: 'S1', kpiCode: 'TBO', minValue: 98, maxValue: 100, score: 5.0, description: 'Excellent' },
  { id: 'S2', kpiCode: 'TBO', minValue: 95, maxValue: 97.99, score: 4.0, description: 'Very Good' },
  { id: 'S3', kpiCode: 'TBO', minValue: 92, maxValue: 94.99, score: 3.5, description: 'Good' },
  { id: 'S4', kpiCode: 'TBO', minValue: 90, maxValue: 91.99, score: 3.0, description: 'Average' },
  { id: 'S5', kpiCode: 'TBO', minValue: 88, maxValue: 89.99, score: 2.0, description: 'Below Average' },
  { id: 'S6', kpiCode: 'TBO', minValue: 0, maxValue: 87.99, score: 1.0, description: 'Critical' },
  { id: 'S7', kpiCode: 'MESAI', minValue: 98, maxValue: 100, score: 4.5, description: 'Excellent' },
  { id: 'S8', kpiCode: 'MESAI', minValue: 95, maxValue: 97.99, score: 3.5, description: 'Good' },
  { id: 'S9', kpiCode: 'MESAI', minValue: 90, maxValue: 94.99, score: 3.0, description: 'Average' },
  { id: 'S10', kpiCode: 'MESAI', minValue: 85, maxValue: 89.99, score: 2.5, description: 'Below Average' },
  { id: 'S11', kpiCode: 'MESAI', minValue: 0, maxValue: 84.99, score: 1.0, description: 'Critical' },
];

export const mockPremiumScales: PremiumScale[] = [
  { id: 'P1', minScore: 4.0, maxScore: 5.0, premiumAmount: 300, bandName: 'Excellent' },
  { id: 'P2', minScore: 3.5, maxScore: 3.99, premiumAmount: 200, bandName: 'Very Good' },
  { id: 'P3', minScore: 3.0, maxScore: 3.49, premiumAmount: 100, bandName: 'Good' },
  { id: 'P4', minScore: 2.5, maxScore: 2.99, premiumAmount: 50, bandName: 'Average' },
  { id: 'P5', minScore: 0, maxScore: 2.49, premiumAmount: 0, bandName: 'No Premium' },
];

export const mockAttendanceMultipliers: AttendanceMultiplier[] = [
  { id: 'AM1', minRatio: 95, maxRatio: 100, multiplier: 1.00 },
  { id: 'AM2', minRatio: 90, maxRatio: 94.99, multiplier: 0.90 },
  { id: 'AM3', minRatio: 85, maxRatio: 89.99, multiplier: 0.80 },
  { id: 'AM4', minRatio: 80, maxRatio: 84.99, multiplier: 0.70 },
  { id: 'AM5', minRatio: 0, maxRatio: 79.99, multiplier: 0.50 },
];

export const mockTrendData = [
  { month: 'Jan', operation: 3.1, sales: 3.8, outbound: 3.4, customerService: 2.9 },
  { month: 'Feb', operation: 3.3, sales: 3.9, outbound: 3.5, customerService: 2.8 },
  { month: 'Mar', operation: 3.2, sales: 4.0, outbound: 3.6, customerService: 3.0 },
  { month: 'Apr', operation: 3.4, sales: 4.1, outbound: 3.7, customerService: 2.7 },
  { month: 'May', operation: 2.86, sales: 4.45, outbound: 3.85, customerService: 1.35 },
];

export const mockPremiumByTeam = [
  { team: 'Operation', total: 100, count: 2 },
  { team: 'Sales', total: 300, count: 1 },
  { team: 'Outbound', total: 135, count: 1 },
  { team: 'Customer Service', total: 0, count: 1 },
];
