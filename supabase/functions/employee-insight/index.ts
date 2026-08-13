import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const anonClient = createClient(
      supabaseUrl,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );
    const {
      data: { user },
      error: authError,
    } = await anonClient.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { targetUserId, tenantId, language } = await req.json();
    if (!targetUserId || !tenantId) {
      return new Response(
        JSON.stringify({ error: "Missing targetUserId or tenantId" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const tr = language === "tr";

    const [
      sessionsRes,
      analysisRes,
      quizAttemptsRes,
      certsRes,
      rewardsRes,
      devPlanRes,
      profileRes,
      assignmentsRes,
      trainingProgressRes,
    ] = await Promise.all([
      supabase
        .from("roleplay_sessions")
        .select("id, status, duration_seconds, score, completed_at, agent_id, ai_feedback, quality_score")
        .eq("user_id", targetUserId)
        .eq("tenant_id", tenantId),
      supabase
        .from("roleplay_analysis_results")
        .select("quality_score, user_sentiment, criteria_evaluation, summary, recommendations, insights")
        .eq("analyzed_user_id", targetUserId)
        .eq("tenant_id", tenantId)
        .order("created_at", { ascending: false })
        .limit(5),
      supabase
        .from("quiz_attempts")
        .select("score, max_score, percentage, passed, time_spent_seconds")
        .eq("user_id", targetUserId)
        .eq("tenant_id", tenantId),
      supabase
        .from("roleplay_certificates")
        .select("id, title, score, issued_at")
        .eq("user_id", targetUserId)
        .eq("tenant_id", tenantId),
      supabase
        .from("user_rewards")
        .select("reward_type, reward_name, points")
        .eq("user_id", targetUserId)
        .eq("tenant_id", tenantId),
      supabase
        .from("roleplay_development_plans")
        .select("weak_areas, overall_score, progress_percentage, mentor_summary")
        .eq("user_id", targetUserId)
        .eq("tenant_id", tenantId)
        .order("created_at", { ascending: false })
        .limit(1),
      supabase
        .from("user_profiles")
        .select("full_name, email, role, plan, created_at")
        .eq("id", targetUserId)
        .maybeSingle(),
      supabase
        .from("roleplay_assignments")
        .select("id, status")
        .eq("assigned_to", targetUserId)
        .eq("tenant_id", tenantId),
      supabase
        .from("training_progress")
        .select("is_completed, progress_percent")
        .eq("user_id", targetUserId)
        .eq("tenant_id", tenantId),
    ]);

    const sessions = sessionsRes.data || [];
    const analyses = analysisRes.data || [];
    const quizAttempts = quizAttemptsRes.data || [];
    const certificates = certsRes.data || [];
    const rewards = rewardsRes.data || [];
    const devPlan = devPlanRes.data?.[0] || null;
    const profile = profileRes.data;
    const assignments = assignmentsRes.data || [];
    const trainingProgress = trainingProgressRes.data || [];

    const completedSessions = sessions.filter(
      (s: any) => s.status === "completed"
    );
    const getQualityScore = (s: any): number => {
      const qs = s.quality_score;
      if (!qs) return 0;
      if (typeof qs === 'number') return qs;
      if (typeof qs === 'object') return qs.qualityScore || qs.totalScore || 0;
      return 0;
    };
    const sessionsWithQuality = completedSessions.filter(
      (s: any) => getQualityScore(s) > 0
    );
    const avgScore =
      sessionsWithQuality.length > 0
        ? Math.round(
            sessionsWithQuality.reduce(
              (sum: number, s: any) => sum + getQualityScore(s),
              0
            ) / sessionsWithQuality.length
          )
        : 0;
    const totalDuration = completedSessions.reduce(
      (sum: number, s: any) => sum + (s.duration_seconds || 0),
      0
    );
    const quizPassRate =
      quizAttempts.length > 0
        ? Math.round(
            (quizAttempts.filter((q: any) => q.passed).length /
              quizAttempts.length) *
              100
          )
        : 0;
    const avgQuizScore =
      quizAttempts.length > 0
        ? Math.round(
            quizAttempts.reduce(
              (sum: number, q: any) => sum + (q.percentage || 0),
              0
            ) / quizAttempts.length
          )
        : 0;
    const completedTraining = trainingProgress.filter(
      (t: any) => t.is_completed
    ).length;
    const totalTraining = trainingProgress.length;
    const completedAssignments = assignments.filter(
      (a: any) => a.status === "completed"
    ).length;
    const totalRewardPoints = rewards.reduce(
      (sum: number, r: any) => sum + (r.points || 0),
      0
    );

    let sentimentAvg = { positive: 0, neutral: 0, negative: 0 };
    const sentimentAnalyses = analyses.filter(
      (a: any) => a.user_sentiment
    );
    if (sentimentAnalyses.length > 0) {
      sentimentAvg = {
        positive: Math.round(
          sentimentAnalyses.reduce(
            (s: number, a: any) => s + (a.user_sentiment?.positive || 0),
            0
          ) / sentimentAnalyses.length
        ),
        neutral: Math.round(
          sentimentAnalyses.reduce(
            (s: number, a: any) => s + (a.user_sentiment?.neutral || 0),
            0
          ) / sentimentAnalyses.length
        ),
        negative: Math.round(
          sentimentAnalyses.reduce(
            (s: number, a: any) => s + (a.user_sentiment?.negative || 0),
            0
          ) / sentimentAnalyses.length
        ),
      };
    }

    const weakAreas = devPlan?.weak_areas || [];

    const engagementScore = Math.min(
      100,
      Math.round(
        (completedSessions.length * 10 +
          quizAttempts.length * 15 +
          completedTraining * 20 +
          certificates.length * 25 +
          totalRewardPoints * 0.05) /
          5
      )
    );

    const consistencyScore =
      completedAssignments > 0 && assignments.length > 0
        ? Math.round((completedAssignments / assignments.length) * 100)
        : 0;

    const overallPerformance = Math.round(
      (avgScore * 0.35 +
        avgQuizScore * 0.2 +
        engagementScore * 0.15 +
        consistencyScore * 0.15 +
        (devPlan?.progress_percentage || 0) * 0.15)
    );

    let attritionRisk: number;
    if (engagementScore < 20 && completedSessions.length < 2) {
      attritionRisk = 85;
    } else if (engagementScore < 40 && avgScore < 40) {
      attritionRisk = 65;
    } else if (engagementScore < 60) {
      attritionRisk = 40;
    } else if (overallPerformance > 70) {
      attritionRisk = 15;
    } else {
      attritionRisk = 30;
    }

    let careerGrowth: number;
    if (overallPerformance > 80 && certificates.length >= 3 && avgQuizScore > 80) {
      careerGrowth = 90;
    } else if (overallPerformance > 65 && avgScore > 60) {
      careerGrowth = 70;
    } else if (overallPerformance > 50) {
      careerGrowth = 50;
    } else {
      careerGrowth = 25;
    }

    const positionSuggestions: string[] = [];
    if (avgScore > 75 && sentimentAvg.positive > 50) {
      positionSuggestions.push(
        tr ? "Takim Lideri" : "Team Leader"
      );
    }
    if (avgQuizScore > 80 && certificates.length >= 2) {
      positionSuggestions.push(
        tr ? "Egitim Koordinatoru" : "Training Coordinator"
      );
    }
    if (consistencyScore > 80 && engagementScore > 70) {
      positionSuggestions.push(
        tr ? "Kalite Guvence Uzmani" : "Quality Assurance Specialist"
      );
    }
    if (overallPerformance > 70) {
      positionSuggestions.push(
        tr ? "Kidemli Uzman" : "Senior Specialist"
      );
    }
    if (positionSuggestions.length === 0) {
      positionSuggestions.push(
        tr ? "Mevcut Pozisyonda Gelisim" : "Growth in Current Position"
      );
    }

    const actions: { title: string; description: string; priority: "high" | "medium" | "low" }[] = [];

    if (avgScore < 50) {
      actions.push({
        title: tr ? "Performans Iyilestirme Plani" : "Performance Improvement Plan",
        description: tr
          ? "Dusuk senaryo puanlarini iyilestirmek icin yoğun egitim programi olusturulmalidir."
          : "An intensive training program should be created to improve low scenario scores.",
        priority: "high",
      });
    }
    if (attritionRisk > 60) {
      actions.push({
        title: tr ? "Catisma Onleme Gorusmesi" : "Retention Discussion",
        description: tr
          ? "Yuksek ayrilma riski nedeniyle bire bir gorusme yapilmali ve motivasyon kaynakları belirlenmelidir."
          : "A one-on-one meeting should be conducted due to high attrition risk to identify motivation sources.",
        priority: "high",
      });
    }
    if (completedTraining < totalTraining * 0.5 && totalTraining > 0) {
      actions.push({
        title: tr ? "Egitim Tamamlama Takibi" : "Training Completion Follow-up",
        description: tr
          ? "Atanan egitimlerin yarisi tamamlanmamis. Egitim planina oncelik verilmeli."
          : "Less than half of assigned trainings are completed. Training plan should be prioritized.",
        priority: "medium",
      });
    }
    if (quizPassRate < 60 && quizAttempts.length > 0) {
      actions.push({
        title: tr ? "Quiz Performans Destegi" : "Quiz Performance Support",
        description: tr
          ? "Quiz basari orani dusuk. Ek calisma materyalleri saglanmali."
          : "Quiz pass rate is low. Additional study materials should be provided.",
        priority: "medium",
      });
    }
    if (sentimentAvg.negative > 40) {
      actions.push({
        title: tr ? "Duygu Durumu Takibi" : "Sentiment Monitoring",
        description: tr
          ? "Negatif duygu durumu yuksek. Is memnuniyeti anketi uygulanmali."
          : "Negative sentiment is high. A job satisfaction survey should be conducted.",
        priority: "medium",
      });
    }
    if (careerGrowth > 70) {
      actions.push({
        title: tr ? "Kariyer Gelisim Plani" : "Career Development Plan",
        description: tr
          ? "Yuksek potansiyel gosteriliyor. Terfi ve yeni sorumluluklar icin degerlendirme yapilmali."
          : "High potential is shown. Assessment for promotion and new responsibilities should be done.",
        priority: "low",
      });
    }
    if (engagementScore > 80) {
      actions.push({
        title: tr ? "Mentor Programi" : "Mentor Program",
        description: tr
          ? "Yuksek baglilik gosteren calisan, yeni calisanlar icin mentor olarak atanabilir."
          : "Highly engaged employee can be assigned as a mentor for new employees.",
        priority: "low",
      });
    }

    const generalEvaluation = tr
      ? `${profile?.full_name || 'Calisan'}, toplam ${sessions.length} senaryodan ${completedSessions.length} tanesini tamamlamistir. Tamamlanan ${sessionsWithQuality.length} oturumun kalite puani ortalamasina gore ortalama performans puani ${avgScore}/100'dur. ${quizAttempts.length} quiz denemesinde ortalama %${avgQuizScore} basari yakalanmistir. ${certificates.length} sertifika kazanilmis, ${completedTraining}/${totalTraining} egitim tamamlanmistir. Genel katilim skoru %${engagementScore} olup gorev tamamlama orani %${consistencyScore}'dir.`
      : `${profile?.full_name || 'Employee'} has completed ${completedSessions.length} out of ${sessions.length} scenarios. Based on the quality scores of ${sessionsWithQuality.length} completed sessions, the average performance score is ${avgScore}/100. In ${quizAttempts.length} quiz attempts, an average of ${avgQuizScore}% was achieved. ${certificates.length} certificates earned, ${completedTraining}/${totalTraining} trainings completed. Overall engagement score is ${engagementScore}% with task completion rate of ${consistencyScore}%.`;

    const insight = {
      generalEvaluation,
      sentimentAnalysis: sentimentAvg,
      attritionRisk,
      careerGrowth,
      positionSuggestions,
      actions,
      overallPerformance,
      engagementScore,
      consistencyScore,
    };

    const stats = {
      totalSessions: sessions.length,
      completedSessions: completedSessions.length,
      avgScore,
      totalDuration,
      quizAttempts: quizAttempts.length,
      quizPassRate,
      avgQuizScore,
      certificates: certificates.length,
      rewards: rewards.length,
      totalRewardPoints,
      completedTraining,
      totalTraining,
      completedAssignments,
      totalAssignments: assignments.length,
      weakAreas,
      devPlanProgress: devPlan?.progress_percentage || 0,
      mentorSummary: devPlan?.mentor_summary || null,
    };

    return new Response(
      JSON.stringify({ insight, stats, profile }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Internal error" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
