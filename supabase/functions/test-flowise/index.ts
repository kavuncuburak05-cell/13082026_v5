import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    console.log("Received request method:", req.method);

    const apiUrl = "http://213.199.34.145:3000/api/v1/prediction/04be7442-8131-489f-ab29-41237b489b29";

    let payload = { question: "CV analiz test iste\u011fi" };

    if (req.method === "POST") {
      try {
        const body = await req.json();
        console.log("Received payload:", body);
        if (body.question || body.input) {
          payload = body;
        }
      } catch (e) {
        console.log("Failed to parse body, using default payload:", e);
      }
    }

    console.log("Calling Flowise API with payload:", payload);

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "Authorization": "Bearer Ujy8pRX5N7qwe1wz98XljXtTXTVMWEbugfn2zq-0mZY",
    };

    const response = await fetch(apiUrl, {
      method: "POST",
      headers,
      body: JSON.stringify(payload)
    });

    console.log("Flowise API response status:", response.status);
    console.log("Flowise API response headers:", Object.fromEntries(response.headers.entries()));

    const responseText = await response.text();
    console.log("Flowise API raw response:", responseText.substring(0, 500));

    if (!response.ok) {
      console.error("Flowise API error:", responseText);
      throw new Error(`Flowise API returned ${response.status}: ${responseText}`);
    }

    let data;
    try {
      data = JSON.parse(responseText);
      console.log("Flowise API parsed response:", data);
    } catch (parseError) {
      console.error("Failed to parse Flowise response as JSON:", parseError);
      throw new Error(`Flowise API returned invalid JSON: ${responseText.substring(0, 200)}`);
    }

    return new Response(
      JSON.stringify(data),
      {
        status: 200,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  } catch (err) {
    console.error("Edge Function error:", err);
    return new Response(
      JSON.stringify({
        error: err.message || "Failed to fetch from Flowise API",
        details: err.toString()
      }),
      {
        status: 500,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  }
});