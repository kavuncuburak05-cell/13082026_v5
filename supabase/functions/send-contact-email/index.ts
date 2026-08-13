import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface ContactRequest {
  fullName: string;
  email: string;
  company?: string;
  message: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const { fullName, email, company, message }: ContactRequest = await req.json();

    if (!fullName || !email || !message) {
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        {
          status: 400,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    const emailContent = `
Yeni Kurumsal İletişim Talebi

Ad Soyad: ${fullName}
E-posta: ${email}
Şirket: ${company || 'Belirtilmemiş'}

Mesaj:
${message}

---
Bu mesaj CV Analiz platformundan gönderilmiştir.
    `;

    console.log("Contact request received:", {
      fullName,
      email,
      company,
      message: message.substring(0, 50) + "...",
    });

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: "İletişim talebiniz alındı. En kısa sürede size dönüş yapılacaktır." 
      }),
      {
        status: 200,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  } catch (error) {
    console.error("Error processing contact request:", error);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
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
