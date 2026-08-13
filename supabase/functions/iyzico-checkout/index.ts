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
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "No authorization header" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { plan, product, billingPeriod, amount, currency, buyerName, buyerSurname, buyerEmail, buyerPhone, buyerAddress, buyerCity, buyerCountry, buyerZipCode, identityNumber } = await req.json();

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { data: profile } = await supabaseAdmin
      .from("user_profiles")
      .select("tenant_id")
      .eq("id", user.id)
      .maybeSingle();

    const conversationId = `pay_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
    const basketId = `basket_${user.id.substring(0, 8)}_${Date.now()}`;
    const paidPrice = amount;

    const callbackUrl = `${Deno.env.get("SUPABASE_URL")}/functions/v1/iyzico-callback`;

    const productNames: Record<string, string> = {
      "cv-analyzer": "Sanalyzer",
      "interview-scheduler": "SAI Agent",
      "sata-miner": "SAtA Miner",
      "savatar": "Savatar",
      "saliytcs": "Saliytcs",
    };

    const productName = productNames[product] || product;
    const planLabel = plan.charAt(0).toUpperCase() + plan.slice(1);

    const requestBody = {
      locale: "tr",
      conversationId,
      price: paidPrice.toString(),
      paidPrice: paidPrice.toString(),
      currency: currency || "TRY",
      basketId,
      paymentGroup: "SUBSCRIPTION",
      callbackUrl,
      enabledInstallments: [1, 2, 3, 6, 9, 12],
      buyer: {
        id: user.id.substring(0, 20),
        name: buyerName || "Ad",
        surname: buyerSurname || "Soyad",
        identityNumber: identityNumber || "11111111111",
        email: buyerEmail || user.email,
        gsmNumber: buyerPhone || "+905000000000",
        registrationDate: new Date().toISOString().replace("T", " ").substring(0, 19),
        lastLoginDate: new Date().toISOString().replace("T", " ").substring(0, 19),
        registrationAddress: buyerAddress || "Turkiye",
        city: buyerCity || "Istanbul",
        country: buyerCountry || "Turkey",
        zipCode: buyerZipCode || "34000",
        ip: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "127.0.0.1",
      },
      billingAddress: {
        address: buyerAddress || "Turkiye",
        zipCode: buyerZipCode || "34000",
        contactName: `${buyerName || "Ad"} ${buyerSurname || "Soyad"}`,
        city: buyerCity || "Istanbul",
        country: buyerCountry || "Turkey",
      },
      basketItems: [
        {
          id: `${product}_${plan}`,
          price: paidPrice.toString(),
          name: `${productName} ${planLabel} - ${billingPeriod === "annual" ? "Yillik" : "Aylik"} Abonelik`,
          category1: "SaaS",
          category2: "Abonelik",
          itemType: "VIRTUAL",
        },
      ],
    };

    const uriPath = "/payment/iyzipos/checkoutform/initialize/auth/ecom";
    const iyzicoResponse = await fetch(`${GATEWAY_BASE_URL}${uriPath}`, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=UTF-8" },
      body: JSON.stringify(requestBody),
    });

    const iyzicoResult = await iyzicoResponse.json();

    if (iyzicoResult.status !== "success") {
      return new Response(
        JSON.stringify({
          error: "iyzico initialization failed",
          errorCode: iyzicoResult.errorCode,
          errorMessage: iyzicoResult.errorMessage,
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    await supabaseAdmin.from("payments").insert({
      user_id: user.id,
      tenant_id: profile?.tenant_id || null,
      conversation_id: conversationId,
      token: iyzicoResult.token,
      plan,
      product,
      amount: paidPrice,
      currency: currency || "TRY",
      status: "pending",
      billing_period: billingPeriod || "monthly",
    });

    return new Response(
      JSON.stringify({
        checkoutFormContent: iyzicoResult.checkoutFormContent,
        paymentPageUrl: iyzicoResult.paymentPageUrl,
        token: iyzicoResult.token,
        conversationId,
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
