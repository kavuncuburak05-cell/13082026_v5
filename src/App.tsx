import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { LanguageProvider } from './contexts/LanguageContext';
import { ProductProvider } from './contexts/ProductContext';
import { Layout } from './components/Layout';
import { SidebarLayout } from './components/SidebarLayout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AdminRoute } from './components/AdminRoute';
import { SuperAdminRoute } from './components/SuperAdminRoute';
import { ModuleRoute } from './components/ModuleRoute';
import { Home } from './pages/Home';
import { DashboardPage } from './pages/Dashboard';
import { Analytics } from './pages/Analytics';
import { AdminPanel } from './pages/AdminPanel';
import { Financial } from './pages/Financial';
import { Pricing } from './pages/Pricing';
import { Signup } from './pages/Signup';
import { Login } from './pages/Login';
import { Product } from './pages/Product';
import { About } from './pages/About';
import { Terms } from './pages/Terms';
import { Privacy } from './pages/Privacy';
import { RefundPolicy } from './pages/RefundPolicy';
import { DistanceSalesAgreement } from './pages/DistanceSalesAgreement';
import { Checkout } from './pages/Checkout';
import AnalysisResults from './pages/AnalysisResults';
import ProfilePage from './pages/ProfilePage';
import SuitableCandidates from './pages/SuitableCandidates';
import { StartAnalysis } from './pages/StartAnalysis';
import { InterviewScheduler } from './pages/InterviewScheduler';
import { AppointmentScheduler } from './pages/AppointmentScheduler';
import { SurveyCall } from './pages/SurveyCall';
import { AppointmentTracking } from './pages/AppointmentTracking';
import { InstallationOperation } from './pages/InstallationOperation';
import { InterviewResults } from './pages/InterviewResults';
import { AgentDesigner } from './pages/AgentDesigner';
import { VoiceLibrary } from './pages/VoiceLibrary';
import { ConversationLogs } from './pages/ConversationLogs';
import VapiCallReports from './pages/VapiCallReports';
import AICrmReports from './pages/AICrmReports';
import AIMulakatSonuclari from './pages/AIMulakatSonuclari';
import { SataMinerOverview } from './pages/SataMiner/Overview';
import { SataMinerResults } from './pages/SataMiner/Results';
import { SataMinerCompanies } from './pages/SataMiner/Companies';
import { DataLabeling } from './pages/SataMiner/DataLabeling';
import { LabelingDashboard } from './pages/SataMiner/LabelingDashboard';
import { EmailMarketing } from './pages/SAForce/EmailMarketing';
import { SavatarOverview } from './pages/Savatar/Overview';
import { SavatarDashboard } from './pages/Savatar/Dashboard';
import { CreateVideo } from './pages/Savatar/CreateVideo';
import { SavatarVideos } from './pages/Savatar/Videos';
import { SavatarAvatars } from './pages/Savatar/Avatars';
import { SavatarProjects } from './pages/Savatar/Projects';
import { SavatarSettings } from './pages/Savatar/Settings';
import { AIInfluencer } from './pages/Savatar/AIInfluencer';
import VideoStudio from './pages/Savatar/VideoStudio';
import SaliytcsOverview from './pages/Saliytcs/Overview';
import SaliytcsResults from './pages/Saliytcs/Results';
import SaliytcsModels from './pages/Saliytcs/Models';
import SaliytcsModelDetail from './pages/Saliytcs/ModelDetail';
import SaliytcsAnalyze from './pages/Saliytcs/Analyze';
import SaliytcsReports from './pages/Saliytcs/Reports';
import { SAIAgent } from './pages/SAIAgent';
import { SaiPlayProduct } from './pages/SaiPlayProduct';
import { SAIAnalytics } from './pages/SAIAnalytics';
import { Saliytcs } from './pages/Saliytcs';
import SAForceOverview from './pages/SAForce/Overview';
import SAForceCustomers from './pages/SAForce/Customers';
import SAForceCustomerDetail from './pages/SAForce/CustomerDetail';
import SAForceDeals from './pages/SAForce/Deals';
import SAForceActivities from './pages/SAForce/Activities';
import SAForcePipeline from './pages/SAForce/Pipeline';
import SAForceTasks from './pages/SAForce/Tasks';
import SAForceEmailSend from './pages/SAForce/EmailSend';
import SAForceEmailSendTracker from './pages/SAForce/EmailSendTracker';
import PerformanceOverview from './pages/Performance/Overview';
import DataImport from './pages/Performance/DataImport';
import Validation from './pages/Performance/Validation';
import CalculationRuns from './pages/Performance/CalculationRuns';
import AgentScorecards from './pages/Performance/AgentScorecards';
import ApprovalCenter from './pages/Performance/ApprovalCenter';
import AICoach from './pages/Performance/AICoach';
import PremiumResults from './pages/Performance/PremiumResults';
import KPISettings from './pages/Performance/KPISettings';
import AuditLog from './pages/Performance/AuditLog';
import APIManagement from './pages/APIManagement';
import APIKeys from './pages/APIKeys';
import { VoiceBridge } from './pages/VoiceBridge';
import RolePlayOverview from './pages/RolePlay/Overview';
import RolePlayScenarios from './pages/RolePlay/Scenarios';
import TaskAssignment from './pages/RolePlay/TaskAssignment';
import RolePlaySessions from './pages/RolePlay/Sessions';
import RolePlayResults from './pages/RolePlay/Results';
import RolePlayAnalytics from './pages/RolePlay/Analytics';
import Leaderboard from './pages/RolePlay/Leaderboard';
import Certificates from './pages/RolePlay/Certificates';
import Playback from './pages/RolePlay/Playback';
import TeamSimulations from './pages/RolePlay/TeamSimulations';
import DevelopmentPlan from './pages/RolePlay/DevelopmentPlan';
import Benchmark from './pages/RolePlay/Benchmark';
import ScenarioMarketplace from './pages/RolePlay/ScenarioMarketplace';
import TrainingVideos from './pages/RolePlay/TrainingVideos';
import TrainingAssignment from './pages/RolePlay/TrainingAssignment';
import MyTraining from './pages/RolePlay/MyTraining';
import Quizzes from './pages/RolePlay/Quizzes';
import QuizEditor from './pages/RolePlay/QuizEditor';
import QuizAssignment from './pages/RolePlay/QuizAssignment';
import MyQuizzes from './pages/RolePlay/MyQuizzes';
import QuizPool from './pages/RolePlay/QuizPool';
import EmployeeReportCard from './pages/RolePlay/EmployeeReportCard';
import Badges from './pages/RolePlay/Badges';

import LiveCoaching from './pages/RolePlay/LiveCoaching';
import PlaybackComparison from './pages/RolePlay/PlaybackComparison';
import AdaptiveDifficulty from './pages/RolePlay/AdaptiveDifficulty';
import ExecutiveSummary from './pages/RolePlay/ExecutiveSummary';
import LearningPaths from './pages/RolePlay/LearningPaths';
import Guardrails from './pages/RolePlay/Guardrails';
import SanormalizOverview from './pages/Sanormaliz/Overview';
import SanormalizAnalyze from './pages/Sanormaliz/Analyze';
import SanormalizResults from './pages/Sanormaliz/Results';
import SanormalizResultDetail from './pages/Sanormaliz/ResultDetail';
import SanormalizDictionary from './pages/Sanormaliz/Dictionary';
import SanormalizRules from './pages/Sanormaliz/Rules';
import SanormalizBatch from './pages/Sanormaliz/BatchProcessing';
import SanormalizReports from './pages/Sanormaliz/Reports';
import SanormalizTeam from './pages/Sanormaliz/TeamCollab';
import SanormalizIndustryPacks from './pages/Sanormaliz/IndustryPacks';
import SanormalizAudio from './pages/Sanormaliz/AudioUpload';
import SanormalizApi from './pages/Sanormaliz/ApiWebhook';
import { CursorTrail, CursorEffectSelector, type CursorEffect } from './components/CursorTrail';
import { useState } from 'react';
import PlayLogin from './pages/SaiPlay/PlayLogin';
import PlayLayout from './pages/SaiPlay/PlayLayout';
import PlayProtectedRoute from './pages/SaiPlay/PlayProtectedRoute';
import MFASetup from './pages/SaiPlay/MFASetup';
import MFAVerify from './pages/SaiPlay/MFAVerify';
import PlaySecurity from './pages/SaiPlay/PlaySecurity';
import TrainingShare from './pages/TrainingShare';
import ScreenRecordings from './pages/ScreenRecordings';
import RecordingAssignments from './pages/SaRecorder/Assignments';
import RecordingCriteria from './pages/SaRecorder/Criteria';
import RecordingLibrary from './pages/SaRecorder/Library';
import SaRecorderDashboard from './pages/SaRecorder/Dashboard';
import SaRecorderOutcomes from './pages/SaRecorder/Outcomes';
import SaRecorderAIAnalysis from './pages/SaRecorder/AIAnalysis';
import SaRecorderActionItems from './pages/SaRecorder/ActionItems';
import SaRecorderPlaybooks from './pages/SaRecorder/Playbooks';
import SaRecorderRiskProfiles from './pages/SaRecorder/RiskProfiles';
import MeetingRecorder from './pages/SaRecorder/MeetingRecorder';
import AttritionReport from './pages/SaRecorder/AttritionReport';

function App() {
  const [cursorEffect, setCursorEffect] = useState<CursorEffect>(() => {
    return (localStorage.getItem('saipath_cursor_effect') as CursorEffect) || 'robots';
  });

  const handleCursorChange = (effect: CursorEffect) => {
    setCursorEffect(effect);
    localStorage.setItem('saipath_cursor_effect', effect);
  };

  return (
    <BrowserRouter>
      <CursorTrail effect={cursorEffect} />
      <CursorEffectSelector value={cursorEffect} onChange={handleCursorChange} />
      <LanguageProvider>
        <AuthProvider>
          <ProductProvider>
            <Routes>
            <Route path="/" element={<Layout><Home /></Layout>} />
            <Route path="/product" element={<Layout><Product /></Layout>} />
            <Route path="/sai-agent" element={<Layout><SAIAgent /></Layout>} />
            <Route path="/savatar" element={<Layout><SavatarOverview /></Layout>} />
            <Route path="/saliytcs-product" element={<Layout><Saliytcs /></Layout>} />
            <Route path="/saiplay-product" element={<Layout><SaiPlayProduct /></Layout>} />
            <Route path="/about" element={<Layout><About /></Layout>} />
            <Route path="/pricing" element={<Layout><Pricing /></Layout>} />
            <Route path="/terms" element={<Layout><Terms /></Layout>} />
            <Route path="/privacy" element={<Layout><Privacy /></Layout>} />
            <Route path="/refund-policy" element={<Layout><RefundPolicy /></Layout>} />
            <Route path="/distance-sales-agreement" element={<Layout><DistanceSalesAgreement /></Layout>} />
            <Route path="/signup" element={<Layout><Signup /></Layout>} />
            <Route path="/login" element={<Layout><Login /></Layout>} />
            <Route path="/checkout" element={<ProtectedRoute><Checkout /></ProtectedRoute>} />
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <SidebarLayout>
                    <DashboardPage />
                  </SidebarLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/start-analysis"
              element={
                <ProtectedRoute>
                  <SidebarLayout>
                    <StartAnalysis />
                  </SidebarLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/interview-scheduler"
              element={
                <ProtectedRoute>
                  <SidebarLayout>
                    <InterviewScheduler />
                  </SidebarLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/appointment-scheduler"
              element={
                <ProtectedRoute>
                  <SidebarLayout>
                    <AppointmentScheduler />
                  </SidebarLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/survey-call"
              element={
                <ProtectedRoute>
                  <SidebarLayout>
                    <SurveyCall />
                  </SidebarLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/appointment-tracking"
              element={
                <ProtectedRoute>
                  <SidebarLayout>
                    <AppointmentTracking />
                  </SidebarLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/installation-operation"
              element={
                <ProtectedRoute>
                  <SidebarLayout>
                    <InstallationOperation />
                  </SidebarLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/agent-designer"
              element={
                <AdminRoute>
                  <SidebarLayout>
                    <AgentDesigner />
                  </SidebarLayout>
                </AdminRoute>
              }
            />
            <Route
              path="/voice-library"
              element={
                <ProtectedRoute>
                  <SidebarLayout>
                    <VoiceLibrary />
                  </SidebarLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/conversation-logs"
              element={
                <ProtectedRoute>
                  <SidebarLayout>
                    <ConversationLogs />
                  </SidebarLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/interview-results"
              element={
                <ProtectedRoute>
                  <SidebarLayout>
                    <InterviewResults />
                  </SidebarLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/sai-analytics"
              element={
                <ProtectedRoute>
                  <SidebarLayout>
                    <SAIAnalytics />
                  </SidebarLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/sai-reports"
              element={
                <ProtectedRoute>
                  <SidebarLayout>
                    <VapiCallReports />
                  </SidebarLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/ai-crm-reports"
              element={
                <ProtectedRoute>
                  <SidebarLayout>
                    <AICrmReports />
                  </SidebarLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/ai-mulakat-sonuclari"
              element={
                <ProtectedRoute>
                  <SidebarLayout>
                    <AIMulakatSonuclari />
                  </SidebarLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/analytics"
              element={
                <ProtectedRoute>
                  <SidebarLayout>
                    <Analytics />
                  </SidebarLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/analysis-results"
              element={
                <ProtectedRoute>
                  <SidebarLayout>
                    <AnalysisResults />
                  </SidebarLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <SidebarLayout>
                    <ProfilePage />
                  </SidebarLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/suitable-candidates"
              element={
                <ProtectedRoute>
                  <SidebarLayout>
                    <SuitableCandidates />
                  </SidebarLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/financial"
              element={
                <SuperAdminRoute>
                  <SidebarLayout>
                    <Financial />
                  </SidebarLayout>
                </SuperAdminRoute>
              }
            />
            <Route
              path="/admin"
              element={
                <AdminRoute>
                  <SidebarLayout>
                    <AdminPanel />
                  </SidebarLayout>
                </AdminRoute>
              }
            />
            <Route
              path="/sata-miner"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_sata_miner">
                    <SidebarLayout>
                      <SataMinerOverview />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/sata-miner/results"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_sata_miner">
                    <SidebarLayout>
                      <SataMinerResults />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/sata-miner/companies"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_sata_miner">
                    <SidebarLayout>
                      <SataMinerCompanies />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/sata-miner/data-labeling"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_sata_miner">
                    <SidebarLayout>
                      <DataLabeling />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/sata-miner/labeling-dashboard"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_sata_miner">
                    <SidebarLayout>
                      <LabelingDashboard />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/savatar/dashboard"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_savatar">
                    <SidebarLayout>
                      <SavatarDashboard />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/savatar/create"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_savatar">
                    <SidebarLayout>
                      <CreateVideo />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/savatar/videos"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_savatar">
                    <SidebarLayout>
                      <SavatarVideos />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/savatar/avatars"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_savatar">
                    <SidebarLayout>
                      <SavatarAvatars />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/savatar/projects"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_savatar">
                    <SidebarLayout>
                      <SavatarProjects />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/savatar/studio"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_savatar">
                    <VideoStudio />
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/savatar/settings"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_savatar">
                    <SidebarLayout>
                      <SavatarSettings />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/savatar/ai-influencer"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_savatar">
                    <SidebarLayout>
                      <AIInfluencer />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/saforce/overview"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_saforce">
                    <SidebarLayout>
                      <SAForceOverview />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/saforce/customers"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_saforce">
                    <SidebarLayout>
                      <SAForceCustomers />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/saforce/customers/:id"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_saforce">
                    <SidebarLayout>
                      <SAForceCustomerDetail />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/saforce/deals"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_saforce">
                    <SidebarLayout>
                      <SAForceDeals />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/saforce/activities"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_saforce">
                    <SidebarLayout>
                      <SAForceActivities />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/saforce/pipeline"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_saforce">
                    <SidebarLayout>
                      <SAForcePipeline />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/saforce/tasks"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_saforce">
                    <SidebarLayout>
                      <SAForceTasks />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/saforce/email-marketing"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_saforce">
                    <SidebarLayout>
                      <EmailMarketing />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/saforce/email-send"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_saforce">
                    <SidebarLayout>
                      <SAForceEmailSend />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/saforce/email-send-tracker"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_saforce">
                    <SidebarLayout>
                      <SAForceEmailSendTracker />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/performance/overview"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_saforce">
                    <SidebarLayout>
                      <PerformanceOverview />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/performance/data-import"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_saforce">
                    <SidebarLayout>
                      <DataImport />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/performance/validation"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_saforce">
                    <SidebarLayout>
                      <Validation />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/performance/calculations"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_saforce">
                    <SidebarLayout>
                      <CalculationRuns />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/performance/scorecards"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_saforce">
                    <SidebarLayout>
                      <AgentScorecards />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/performance/approval"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_saforce">
                    <SidebarLayout>
                      <ApprovalCenter />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/performance/ai-coach"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_saforce">
                    <SidebarLayout>
                      <AICoach />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/performance/premium-results"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_saforce">
                    <SidebarLayout>
                      <PremiumResults />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/performance/kpi-settings"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_saforce">
                    <SidebarLayout>
                      <KPISettings />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/performance/audit-log"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_saforce">
                    <SidebarLayout>
                      <AuditLog />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/roleplay/overview"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_roleplay">
                    <SidebarLayout>
                      <RolePlayOverview />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/roleplay/scenarios"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_roleplay">
                    <SidebarLayout>
                      <RolePlayScenarios />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/roleplay/task-assignment"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_roleplay">
                    <SidebarLayout>
                      <TaskAssignment />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/roleplay/sessions"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_roleplay">
                    <SidebarLayout>
                      <RolePlaySessions />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/roleplay/results"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_roleplay">
                    <SidebarLayout>
                      <RolePlayResults />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/roleplay/analytics"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_roleplay">
                    <SidebarLayout>
                      <RolePlayAnalytics />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/roleplay/leaderboard"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_roleplay">
                    <SidebarLayout>
                      <Leaderboard />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/roleplay/certificates"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_roleplay">
                    <SidebarLayout>
                      <Certificates />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/roleplay/playback"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_roleplay">
                    <SidebarLayout>
                      <Playback />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/roleplay/team"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_roleplay">
                    <SidebarLayout>
                      <TeamSimulations />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/roleplay/development"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_roleplay">
                    <SidebarLayout>
                      <DevelopmentPlan />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/roleplay/benchmark"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_roleplay">
                    <SidebarLayout>
                      <Benchmark />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/roleplay/marketplace"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_roleplay">
                    <SidebarLayout>
                      <ScenarioMarketplace />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/roleplay/training-videos"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_roleplay">
                    <SidebarLayout>
                      <TrainingVideos />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/roleplay/training-assignment"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_roleplay">
                    <SidebarLayout>
                      <TrainingAssignment />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/roleplay/my-training"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_roleplay">
                    <SidebarLayout>
                      <MyTraining />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/roleplay/quizzes"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_roleplay">
                    <SidebarLayout>
                      <Quizzes />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/roleplay/quiz-editor"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_roleplay">
                    <SidebarLayout>
                      <QuizEditor />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/roleplay/quiz-assignment"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_roleplay">
                    <SidebarLayout>
                      <QuizAssignment />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/roleplay/my-quizzes"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_roleplay">
                    <SidebarLayout>
                      <MyQuizzes />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/roleplay/quiz-pool"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_roleplay">
                    <SidebarLayout>
                      <QuizPool />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/roleplay/employee-report"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_roleplay">
                    <SidebarLayout>
                      <EmployeeReportCard />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/roleplay/badges"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_roleplay">
                    <SidebarLayout>
                      <Badges />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/roleplay/live-coaching"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_roleplay">
                    <SidebarLayout>
                      <LiveCoaching />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/roleplay/playback-comparison"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_roleplay">
                    <SidebarLayout>
                      <PlaybackComparison />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/roleplay/adaptive-difficulty"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_roleplay">
                    <SidebarLayout>
                      <AdaptiveDifficulty />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/roleplay/executive-summary"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_roleplay">
                    <SidebarLayout>
                      <ExecutiveSummary />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/roleplay/learning-paths"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_roleplay">
                    <SidebarLayout>
                      <LearningPaths />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/roleplay/guardrails"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_roleplay">
                    <SidebarLayout>
                      <Guardrails />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/saliytcs"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_saliytcs">
                    <SidebarLayout>
                      <SaliytcsOverview />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/saliytcs/results/:id"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_saliytcs">
                    <SidebarLayout>
                      <SaliytcsResults />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/saliytcs/models"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_saliytcs">
                    <SidebarLayout>
                      <SaliytcsModels />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/saliytcs/models/:id"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_saliytcs">
                    <SidebarLayout>
                      <SaliytcsModelDetail />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/saliytcs/analyze"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_saliytcs">
                    <SidebarLayout>
                      <SaliytcsAnalyze />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/saliytcs/reports"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_saliytcs">
                    <SidebarLayout>
                      <SaliytcsReports />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/sanormaliz"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_sanormalizasyon">
                    <SidebarLayout>
                      <SanormalizOverview />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/sanormaliz/analyze"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_sanormalizasyon">
                    <SidebarLayout>
                      <SanormalizAnalyze />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/sanormaliz/results"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_sanormalizasyon">
                    <SidebarLayout>
                      <SanormalizResults />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/sanormaliz/results/:id"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_sanormalizasyon">
                    <SidebarLayout>
                      <SanormalizResultDetail />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/sanormaliz/dictionary"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_sanormalizasyon">
                    <SidebarLayout>
                      <SanormalizDictionary />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/sanormaliz/rules"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_sanormalizasyon">
                    <SidebarLayout>
                      <SanormalizRules />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/sanormaliz/batch"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_sanormalizasyon">
                    <SidebarLayout>
                      <SanormalizBatch />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/sanormaliz/reports"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_sanormalizasyon">
                    <SidebarLayout>
                      <SanormalizReports />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/sanormaliz/team"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_sanormalizasyon">
                    <SidebarLayout>
                      <SanormalizTeam />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/sanormaliz/industry-packs"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_sanormalizasyon">
                    <SidebarLayout>
                      <SanormalizIndustryPacks />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/sanormaliz/audio"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_sanormalizasyon">
                    <SidebarLayout>
                      <SanormalizAudio />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/sanormaliz/api"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_sanormalizasyon">
                    <SidebarLayout>
                      <SanormalizApi />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/screen-recordings"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_sarecorder">
                    <SidebarLayout>
                      <ScreenRecordings />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/sarecorder/library"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_sarecorder">
                    <SidebarLayout>
                      <RecordingLibrary />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/sarecorder/assignments"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_sarecorder">
                    <SidebarLayout>
                      <RecordingAssignments />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/sarecorder/criteria"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_sarecorder">
                    <SidebarLayout>
                      <RecordingCriteria />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/sarecorder/dashboard"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_sarecorder">
                    <SidebarLayout>
                      <SaRecorderDashboard />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/sarecorder/outcomes"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_sarecorder">
                    <SidebarLayout>
                      <SaRecorderOutcomes />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/sarecorder/ai-analysis"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_sarecorder">
                    <SidebarLayout>
                      <SaRecorderAIAnalysis />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/sarecorder/actions"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_sarecorder">
                    <SidebarLayout>
                      <SaRecorderActionItems />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/sarecorder/playbooks"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_sarecorder">
                    <SidebarLayout>
                      <SaRecorderPlaybooks />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/sarecorder/risk-profiles"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_sarecorder">
                    <SidebarLayout>
                      <SaRecorderRiskProfiles />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/sarecorder/attrition-report"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_sarecorder">
                    <SidebarLayout>
                      <AttritionReport />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/sarecorder/meetings"
              element={
                <ProtectedRoute>
                  <ModuleRoute requiredModule="module_sarecorder">
                    <SidebarLayout>
                      <MeetingRecorder />
                    </SidebarLayout>
                  </ModuleRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/api-management"
              element={
                <AdminRoute>
                  <SidebarLayout>
                    <APIManagement />
                  </SidebarLayout>
                </AdminRoute>
              }
            />
            <Route
              path="/api-keys"
              element={
                <ProtectedRoute>
                  <SidebarLayout>
                    <APIKeys />
                  </SidebarLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/sai-demos"
              element={
                <ProtectedRoute>
                  <VoiceBridge />
                </ProtectedRoute>
              }
            />

            <Route path="/training/share/:token" element={<TrainingShare />} />
            <Route path="/play/:tenantSlug/login" element={<PlayLogin />} />
            <Route path="/play/:tenantSlug/mfa/setup" element={<MFASetup />} />
            <Route path="/play/:tenantSlug/mfa/verify" element={<MFAVerify />} />
            <Route
              path="/play/:tenantSlug"
              element={
                <PlayProtectedRoute>
                  <PlayLayout />
                </PlayProtectedRoute>
              }
            >
              <Route index element={<Navigate to="overview" replace />} />
              <Route path="overview" element={<RolePlayOverview />} />
              <Route path="scenarios" element={<RolePlayScenarios />} />
              <Route path="marketplace" element={<ScenarioMarketplace />} />
              <Route path="task-assignment" element={<TaskAssignment />} />
              <Route path="sessions" element={<RolePlaySessions />} />
              <Route path="team" element={<TeamSimulations />} />
              <Route path="results" element={<RolePlayResults />} />
              <Route path="playback" element={<Playback />} />
              <Route path="analytics" element={<RolePlayAnalytics />} />
              <Route path="leaderboard" element={<Leaderboard />} />
              <Route path="benchmark" element={<Benchmark />} />
              <Route path="development" element={<DevelopmentPlan />} />
              <Route path="certificates" element={<Certificates />} />
              <Route path="training-videos" element={<TrainingVideos />} />
              <Route path="training-assignment" element={<TrainingAssignment />} />
              <Route path="my-training" element={<MyTraining />} />
              <Route path="quizzes" element={<Quizzes />} />
              <Route path="quiz-editor" element={<QuizEditor />} />
              <Route path="quiz-assignment" element={<QuizAssignment />} />
              <Route path="my-quizzes" element={<MyQuizzes />} />
              <Route path="quiz-pool" element={<QuizPool />} />
              <Route path="employee-report" element={<EmployeeReportCard />} />
              <Route path="badges" element={<Badges />} />
              <Route path="live-coaching" element={<LiveCoaching />} />
              <Route path="playback-comparison" element={<PlaybackComparison />} />
              <Route path="adaptive-difficulty" element={<AdaptiveDifficulty />} />
              <Route path="executive-summary" element={<ExecutiveSummary />} />
              <Route path="learning-paths" element={<LearningPaths />} />
              <Route path="security" element={<PlaySecurity />} />
            </Route>
          </Routes>
          </ProductProvider>
        </AuthProvider>
      </LanguageProvider>
    </BrowserRouter>
  );
}

export default App;
