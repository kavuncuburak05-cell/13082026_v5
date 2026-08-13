import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, X-Client-Info, Apikey",
};

const GATEWAY_BASE_URL = "http://213.199.34.145:8080/api/iyzico";

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    let token = "";

    const contentType = req.headers.get("content-type") || "";
    if (contentType.includes("application/x-www-form-urlencoded")) {
      const formData = await req.formData();
      token = formData.get("token")?.toString() || "";
    } else {
      const body = await req.json();
      token = body.token || "";
    }

    if (!token) {
      return new Response(
        JSON.stringify({ error: "Token is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { data: payment } = await supabaseAdmin
      .from("payments")
      .select("*, user_profiles:user_id(tenant_id)")
      .eq("token", token)
      .maybeSingle();

    if (!payment) {
      return new Response(
        JSON.stringify({ error: "Payment not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const uriPath = "/payment/iyzipos/checkoutform/auth/ecom/detail";
    const retrieveBody = {
      locale: "tr",
      conversationId: payment.conversation_id,
      token,
    };

    const iyzicoResponse = await fetch(`${GATEWAY_BASE_URL}${uriPath}`, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=UTF-8" },
      body: JSON.stringify(retrieveBody),
    });

    const result = await iyzicoResponse.json();

    const isSuccess = result.status === "success" && result.paymentStatus === "SUCCESS";

    await supabaseAdmin
      .from("payments")
      .update({
        status: isSuccess ? "success" : "failed",
        payment_id: result.paymentId || null,
        paid_amount: result.paidPrice || 0,
        card_type: result.cardType || null,
        card_association: result.cardAssociation || null,
        card_family: result.cardFamily || null,
        bin_number: result.binNumber || null,
        last_four_digits: result.lastFourDigits || null,
        fraud_status: result.fraudStatus || null,
        error_code: result.errorCode || null,
        error_message: result.errorMessage || null,
        updated_at: new Date().toISOString(),
      })
      .eq("token", token);

    if (isSuccess) {
      await supabaseAdmin
        .from("user_profiles")
        .update({
          subscription_plan: payment.plan,
          billing_period: payment.billing_period,
        })
        .eq("id", payment.user_id);
    }

    const frontendUrl = Deno.env.get("FRONTEND_URL") || req.headers.get("origin") || "";
    const redirectUrl = frontendUrl
      ? `${frontendUrl}/checkout?token=${token}&status=${isSuccess ? "success" : "failed"}`
      : "";

    if (redirectUrl && (contentType.includes("application/x-www-form-urlencoded") || req.method === "POST")) {
      return new Response(null, {
        status: 302,
        headers: {
          ...corsHeaders,
          Location: redirectUrl,
        },
      });
    }

    return new Response(
      JSON.stringify({
        status: isSuccess ? "success" : "failed",
        paymentId: result.paymentId,
        paymentStatus: result.paymentStatus,
        errorCode: result.errorCode,
        errorMessage: result.errorMessage,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: "Internal server error", details: (error as Error).message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
