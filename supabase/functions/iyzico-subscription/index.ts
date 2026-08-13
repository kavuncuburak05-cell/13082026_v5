import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, X-Client-Info, Apikey",
};

const GATEWAY_BASE_URL = "http://213.199.34.145:8080/api/iyzico";

async function gatewayPost(path: string, body: Record<string, unknown> = {}) {
  const url = `${GATEWAY_BASE_URL}${path}`;
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=UTF-8" },
    body: JSON.stringify(body),
  });
  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch {
    return { rawResponse: text, httpStatus: response.status };
  }
}

async function gatewayGet(path: string, queryString = "", jsonBody?: Record<string, unknown>) {
  const url = `${GATEWAY_BASE_URL}${path}${queryString ? "?" + queryString : ""}`;
  const headers: Record<string, string> = { "Accept": "application/json" };
  const opts: RequestInit = { method: "GET", headers };
  if (jsonBody != null) {
    headers["Content-Type"] = "application/json; charset=UTF-8";
    opts.body = JSON.stringify(jsonBody);
  }
  const response = await fetch(url, opts);
  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch {
    return { rawResponse: text, httpStatus: response.status };
  }
}

async function gatewayDelete(path: string) {
  const url = `${GATEWAY_BASE_URL}${path}`;
  const response = await fetch(url, {
    method: "DELETE",
    headers: { "Accept": "application/json" },
  });
  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch {
    return { rawResponse: text, httpStatus: response.status };
  }
}

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return jsonResponse({ error: "No authorization header" }, 401);
    }

    const token = authHeader.replace("Bearer ", "");

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const {
      data: { user },
      error: userError,
    } = await supabaseAdmin.auth.getUser(token);
    if (userError || !user) {
      return jsonResponse({ error: "Unauthorized", details: userError?.message }, 401);
    }

    const { data: userProfile } = await supabaseAdmin
      .from("user_profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    if (
      !userProfile ||
      (userProfile.role !== "admin" && userProfile.role !== "superadmin")
    ) {
      return jsonResponse({ error: "Admin access required" }, 403);
    }

    const body = await req.json();
    const { action } = body;

    switch (action) {
      case "createProduct": {
        const result = await gatewayPost("/v2/subscription/products", {
          locale: body.locale || "tr",
          conversationId: body.conversationId || `conv_${Date.now()}`,
          name: body.name,
          description: body.description || "",
        });
        return jsonResponse(result);
      }

      case "updateProduct": {
        const result = await gatewayPost(
          `/v2/subscription/products/${body.productReferenceCode}`,
          {
            locale: body.locale || "tr",
            conversationId: body.conversationId || `conv_${Date.now()}`,
            name: body.name,
            description: body.description || "",
          }
        );
        return jsonResponse(result);
      }

      case "deleteProduct": {
        const result = await gatewayDelete(
          `/v2/subscription/products/${body.productReferenceCode}`
        );
        return jsonResponse(result);
      }

      case "listProducts": {
        const result = await gatewayGet("/v2/subscription/products", "", {
          page: body.page || 1,
          count: body.count || 50,
        });
        return jsonResponse(result);
      }

      case "createPlan": {
        const planBody: Record<string, unknown> = {
          locale: body.locale || "tr",
          conversationId: body.conversationId || `conv_${Date.now()}`,
          name: body.name,
          price: body.price,
          currencyCode: body.currencyCode || "TRY",
          paymentInterval: body.paymentInterval,
          paymentIntervalCount: body.paymentIntervalCount || 1,
          planPaymentType: body.planPaymentType || "RECURRING",
          trialPeriodDays: body.trialPeriodDays || 0,
        };
        if (body.recurrenceCount) {
          planBody.recurrenceCount = body.recurrenceCount;
        }
        const result = await gatewayPost(
          `/v2/subscription/products/${body.productReferenceCode}/pricing-plans`,
          planBody
        );
        return jsonResponse(result);
      }

      case "listPlans": {
        const qs = new URLSearchParams({
          page: String(body.page || 1),
          count: String(body.count || 20),
        }).toString();
        const result = await gatewayGet(
          `/v2/subscription/products/${body.productReferenceCode}/pricing-plans`,
          qs
        );
        return jsonResponse(result);
      }

      case "planDetail": {
        const result = await gatewayGet(
          `/v2/subscription/pricing-plans/${body.pricingPlanReferenceCode}`,
          ""
        );
        return jsonResponse(result);
      }

      case "updatePlan": {
        const result = await gatewayPost(
          `/v2/subscription/pricing-plans/${body.pricingPlanReferenceCode}`,
          {
            name: body.name,
            trialPeriodDays: body.trialPeriodDays,
          }
        );
        return jsonResponse(result);
      }

      case "deletePlan": {
        const result = await gatewayDelete(
          `/v2/subscription/pricing-plans/${body.pricingPlanReferenceCode}`
        );
        return jsonResponse(result);
      }

      case "searchSubscriptions": {
        const params = new URLSearchParams();
        params.set("locale", body.locale || "tr");
        params.set("page", String(body.page || 1));
        params.set("count", String(body.count || 50));
        if (body.subscriptionStatus) {
          params.set("subscriptionStatus", body.subscriptionStatus);
        }
        const result = await gatewayGet(
          "/v2/subscription/subscriptions",
          params.toString()
        );
        return jsonResponse(result);
      }

      case "subscriptionDetail": {
        const result = await gatewayGet(
          `/v2/subscription/subscriptions/${body.subscriptionReferenceCode}`,
          ""
        );
        return jsonResponse(result);
      }

      case "initSubscriptionNon3D": {
        const result = await gatewayPost("/v2/subscription/initialize", {
          pricingPlanReferenceCode: body.pricingPlanReferenceCode,
          subscriptionInitialStatus: body.subscriptionInitialStatus || "ACTIVE",
          conversationId: body.conversationId || `conv_${Date.now()}`,
          customer: body.customer,
          paymentCard: body.paymentCard,
        });
        return jsonResponse(result);
      }

      case "initSubscriptionCheckout": {
        const result = await gatewayPost(
          "/v2/subscription/checkoutform/initialize",
          {
            locale: body.locale || "tr",
            conversationId: body.conversationId || `conv_${Date.now()}`,
            callbackUrl: body.callbackUrl,
            pricingPlanReferenceCode: body.pricingPlanReferenceCode,
            subscriptionInitialStatus:
              body.subscriptionInitialStatus || "ACTIVE",
            customer: body.customer,
          }
        );
        return jsonResponse(result);
      }

      case "checkoutFormResult": {
        const result = await gatewayGet(
          `/v2/subscription/checkoutform/${body.token}`,
          ""
        );
        return jsonResponse(result);
      }

      case "initSubscriptionWithCustomer": {
        const result = await gatewayPost(
          "/v2/subscription/initialize/with-customer",
          {
            subscriptionInitialStatus: body.subscriptionInitialStatus || "ACTIVE",
            pricingPlanReferenceCode: body.pricingPlanReferenceCode,
            customerReferenceCode: body.customerReferenceCode,
          }
        );
        return jsonResponse(result);
      }

      case "activateSubscription": {
        const result = await gatewayPost(
          `/v2/subscription/subscriptions/${body.subscriptionReferenceCode}/activate`,
          { referenceCode: body.subscriptionReferenceCode }
        );
        return jsonResponse(result);
      }

      case "cancelSubscription": {
        const result = await gatewayPost(
          `/v2/subscription/subscriptions/${body.subscriptionReferenceCode}/cancel`,
          { subscriptionReferenceCode: body.subscriptionReferenceCode }
        );
        return jsonResponse(result);
      }

      case "upgradeSubscription": {
        const result = await gatewayPost(
          `/v2/subscription/subscriptions/${body.subscriptionReferenceCode}/upgrade`,
          {
            newPricingPlanReferenceCode: body.newPricingPlanReferenceCode,
            upgradePeriod: body.upgradePeriod || "NOW",
            useTrial: body.useTrial || false,
            resetRecurrenceCount: body.resetRecurrenceCount || true,
          }
        );
        return jsonResponse(result);
      }

      case "retryPayment": {
        const result = await gatewayPost(
          "/v2/subscription/operation/retry",
          { referenceCode: body.referenceCode }
        );
        return jsonResponse(result);
      }

      case "updateCustomer": {
        const custBody: Record<string, unknown> = {};
        if (body.name) custBody.name = body.name;
        if (body.surname) custBody.surname = body.surname;
        if (body.email) custBody.email = body.email;
        if (body.gsmNumber) custBody.gsmNumber = body.gsmNumber;
        if (body.identityNumber) custBody.identityNumber = body.identityNumber;
        if (body.billingAddress) custBody.billingAddress = body.billingAddress;
        if (body.shippingAddress) custBody.shippingAddress = body.shippingAddress;
        const result = await gatewayPost(
          `/v2/subscription/customers/${body.customerReferenceCode}`,
          custBody
        );
        return jsonResponse(result);
      }

      case "listCustomers": {
        const qs = new URLSearchParams({
          page: String(body.page || 1),
          count: String(body.count || 20),
        }).toString();
        const result = await gatewayGet("/v2/subscription/customers", qs);
        return jsonResponse(result);
      }

      case "customerDetail": {
        const result = await gatewayGet(
          `/v2/subscription/customers/${body.customerReferenceCode}`,
          ""
        );
        return jsonResponse(result);
      }

      case "updateSubscriptionCard": {
        const cardBody: Record<string, unknown> = {
          locale: body.locale || "tr",
          callbackUrl: body.callbackUrl,
          customerReferenceCode: body.customerReferenceCode,
        };
        if (body.subscriptionReferenceCode) {
          cardBody.subscriptionReferenceCode = body.subscriptionReferenceCode;
        }
        const result = await gatewayPost(
          "/v2/subscription/card-update/checkoutform/initialize",
          cardBody
        );
        return jsonResponse(result);
      }

      case "getClientConfig": {
        const response = await fetch(`${GATEWAY_BASE_URL}/client-config`, {
          headers: { "Accept": "application/json" },
        });
        const text = await response.text();
        try {
          return jsonResponse(JSON.parse(text));
        } catch {
          return jsonResponse({ rawResponse: text });
        }
      }

      default:
        return jsonResponse({ error: `Unknown action: ${action}` }, 400);
    }
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    return jsonResponse({ error: msg, details: msg }, 500);
  }
});
