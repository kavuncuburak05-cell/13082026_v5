import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";
import JSZip from "npm:jszip@3.10.1";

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
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    const userClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user }, error: authError } = await userClient.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: profile } = await supabase
      .from("user_profiles")
      .select("role, tenant_id")
      .eq("id", user.id)
      .maybeSingle();

    if (!profile || !["admin", "superadmin"].includes(profile.role)) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { training_video_id, zip_storage_path } = await req.json();

    if (!training_video_id || !zip_storage_path) {
      return new Response(
        JSON.stringify({ error: "Missing training_video_id or zip_storage_path" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    await supabase
      .from("training_videos")
      .update({ scorm_status: "processing" })
      .eq("id", training_video_id);

    const { data: zipData, error: downloadError } = await supabase.storage
      .from("scorm-packages")
      .download(zip_storage_path);

    if (downloadError || !zipData) {
      await supabase
        .from("training_videos")
        .update({ scorm_status: "error" })
        .eq("id", training_video_id);
      return new Response(
        JSON.stringify({ error: "Failed to download ZIP", details: downloadError?.message }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const arrayBuffer = await zipData.arrayBuffer();
    const zip = await JSZip.loadAsync(arrayBuffer);

    const basePath = zip_storage_path.replace(/\.zip$/i, "");
    let entryFile = "";
    const fileEntries = Object.keys(zip.files).filter(
      (name) => !zip.files[name].dir
    );

    const manifestFile = fileEntries.find(
      (f) => f.toLowerCase() === "imsmanifest.xml" || f.toLowerCase().endsWith("/imsmanifest.xml")
    );

    if (manifestFile) {
      const manifestContent = await zip.files[manifestFile].async("string");
      const hrefMatch = manifestContent.match(/href\s*=\s*["']([^"']+\.html?)["']/i);
      if (hrefMatch) {
        const manifestDir = manifestFile.includes("/")
          ? manifestFile.substring(0, manifestFile.lastIndexOf("/") + 1)
          : "";
        entryFile = manifestDir + hrefMatch[1];
      }
    }

    if (!entryFile) {
      const candidates = [
        "shared/index.html",
        "index.html",
        "shared/index.htm",
        "index.htm",
      ];
      for (const candidate of candidates) {
        const found = fileEntries.find(
          (f) => f.toLowerCase() === candidate || f.toLowerCase().endsWith("/" + candidate)
        );
        if (found) {
          entryFile = found;
          break;
        }
      }
    }

    if (!entryFile && fileEntries.length > 0) {
      const htmlFiles = fileEntries.filter((f) => /\.html?$/i.test(f));
      if (htmlFiles.length > 0) {
        entryFile = htmlFiles[0];
      }
    }

    const BATCH_SIZE = 10;
    for (let i = 0; i < fileEntries.length; i += BATCH_SIZE) {
      const batch = fileEntries.slice(i, i + BATCH_SIZE);
      await Promise.all(
        batch.map(async (filePath) => {
          const fileData = await zip.files[filePath].async("uint8array");
          const storagePath = `${basePath}/${filePath}`;
          const contentType = getContentType(filePath);

          await supabase.storage
            .from("scorm-packages")
            .upload(storagePath, fileData, {
              contentType,
              upsert: true,
            });
        })
      );
    }

    const { data: publicUrlData } = supabase.storage
      .from("scorm-packages")
      .getPublicUrl(`${basePath}/${entryFile}`);

    const videoUrl = publicUrlData?.publicUrl || "";

    await supabase
      .from("training_videos")
      .update({
        scorm_status: "ready",
        scorm_entry_file: entryFile,
        video_url: videoUrl,
        updated_at: new Date().toISOString(),
      })
      .eq("id", training_video_id);

    return new Response(
      JSON.stringify({
        success: true,
        entry_file: entryFile,
        video_url: videoUrl,
        files_extracted: fileEntries.length,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: "Internal error", details: err.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

function getContentType(filename: string): string {
  const ext = filename.split(".").pop()?.toLowerCase() || "";
  const types: Record<string, string> = {
    html: "text/html",
    htm: "text/html",
    css: "text/css",
    js: "application/javascript",
    json: "application/json",
    xml: "application/xml",
    xsd: "application/xml",
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    gif: "image/gif",
    svg: "image/svg+xml",
    webp: "image/webp",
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
    swf: "application/x-shockwave-flash",
  };
  return types[ext] || "application/octet-stream";
}
