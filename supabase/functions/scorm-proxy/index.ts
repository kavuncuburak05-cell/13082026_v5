import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, X-Client-Info, Apikey",
};

const scormShim = `<script>
var API = {
  LMSInitialize: function() { return "true"; },
  LMSFinish: function() { return "true"; },
  LMSGetValue: function() { return ""; },
  LMSSetValue: function() { return "true"; },
  LMSCommit: function() { return "true"; },
  LMSGetLastError: function() { return "0"; },
  LMSGetErrorString: function() { return ""; },
  LMSGetDiagnostic: function() { return ""; }
};
var API_1484_11 = {
  Initialize: function() { return "true"; },
  Terminate: function() { return "true"; },
  GetValue: function() { return ""; },
  SetValue: function() { return "true"; },
  Commit: function() { return "true"; },
  GetLastError: function() { return "0"; },
  GetErrorString: function() { return ""; },
  GetDiagnostic: function() { return ""; }
};
</script>`;

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const storagePath = url.searchParams.get("path");

    if (!storagePath) {
      return new Response(JSON.stringify({ error: "Missing path parameter" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    const { data, error } = await supabase.storage
      .from("scorm-packages")
      .download(storagePath);

    if (error || !data) {
      return new Response(
        JSON.stringify({ error: "File not found", details: error?.message }),
        {
          status: 404,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const ext = storagePath.split(".").pop()?.toLowerCase() || "";
    const contentType = getContentType(ext);

    if (contentType === "text/html") {
      let html = await data.text();

      const basePath = storagePath.substring(0, storagePath.lastIndexOf("/") + 1);
      const proxyBase = `${supabaseUrl}/functions/v1/scorm-proxy?path=`;

      html = rewriteRelativeUrls(html, proxyBase, basePath);

      if (/<\/head>/i.test(html)) {
        html = html.replace(/<\/head>/i, `${scormShim}</head>`);
      } else {
        html = scormShim + html;
      }

      return new Response(html, {
        headers: {
          ...corsHeaders,
          "Content-Type": "text/html; charset=utf-8",
        },
      });
    }

    const arrayBuffer = await data.arrayBuffer();
    return new Response(arrayBuffer, {
      headers: {
        ...corsHeaders,
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=3600",
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: "Internal error", details: message }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});

function rewriteRelativeUrls(html: string, proxyBase: string, basePath: string): string {
  return html.replace(
    /(src|href)\s*=\s*["'](?!https?:\/\/|\/\/|data:|javascript:|#|mailto:)([^"']+)["']/gi,
    (_match, attr, relativePath) => {
      const fullPath = basePath + relativePath;
      return `${attr}="${proxyBase}${encodeURIComponent(fullPath)}"`;
    }
  );
}

function getContentType(ext: string): string {
  const types: Record<string, string> = {
    html: "text/html",
    htm: "text/html",
    css: "text/css",
    js: "application/javascript",
    mjs: "application/javascript",
    json: "application/json",
    xml: "application/xml",
    xsd: "application/xml",
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    gif: "image/gif",
    svg: "image/svg+xml",
    webp: "image/webp",
    ico: "image/x-icon",
    mp4: "video/mp4",
    webm: "video/webm",
    mp3: "audio/mpeg",
    wav: "audio/wav",
    ogg: "audio/ogg",
    woff: "font/woff",
    woff2: "font/woff2",
    ttf: "font/ttf",
    eot: "application/vnd.ms-fontobject",
    pdf: "application/pdf",
    txt: "text/plain",
    csv: "text/csv",
  };
  return types[ext] || "application/octet-stream";
}
