// Supabase Edge Function : envoie un e-mail à chaque nouvelle candidature.
// Appelée par un Database Webhook (table « inscriptions », événement INSERT).
// Secrets à définir dans Supabase › Edge Functions › Secrets :
//   RESEND_API_KEY   clé API Resend (re_…)
//   NOTIFY_EMAIL     adresse qui reçoit les notifications
//   WEBHOOK_SECRET   texte secret partagé avec le webhook (en-tête x-webhook-secret)

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") ?? "";
const NOTIFY_EMAIL = Deno.env.get("NOTIFY_EMAIL") ?? "";
const WEBHOOK_SECRET = Deno.env.get("WEBHOOK_SECRET") ?? "";
const ADMIN_URL = "https://congodigitalacademy.com/admin";

function esc(v: unknown): string {
  return String(v ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  if (!WEBHOOK_SECRET || req.headers.get("x-webhook-secret") !== WEBHOOK_SECRET) {
    return new Response("Unauthorized", { status: 401 });
  }

  let payload: { type?: string; record?: Record<string, unknown> };
  try {
    payload = await req.json();
  } catch {
    return new Response("Bad request", { status: 400 });
  }
  const r = payload.record;
  if (payload.type !== "INSERT" || !r) return new Response("ignored");

  const lignes: [string, unknown][] = [
    ["Nom", `${r.prenom ?? ""} ${r.nom ?? ""}`],
    ["E-mail", r.email],
    ["WhatsApp", r.whatsapp],
    ["Ville", r.ville],
    ["Âge", r.age],
    ["Parcours", r.parcours],
    ["Situation", r.situation],
    ["Motivation", r.motivation],
  ];
  const html = `
    <div style="font-family:Arial,sans-serif;font-size:15px;color:#13241B">
      <h2 style="color:#0B8A4A;margin:0 0 12px">Nouvelle candidature</h2>
      <table cellpadding="6" style="border-collapse:collapse">
        ${lignes.filter(([, v]) => v !== null && v !== undefined && v !== "")
          .map(([k, v]) => `<tr><td style="color:#44554B;vertical-align:top"><b>${esc(k)}</b></td><td>${esc(v)}</td></tr>`)
          .join("")}
      </table>
      <p style="margin-top:16px"><a href="${ADMIN_URL}" style="color:#0B8A4A">Ouvrir l'administration</a></p>
    </div>`;

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: "Congo Digital Academy <onboarding@resend.dev>",
      to: [NOTIFY_EMAIL],
      reply_to: String(r.email ?? ""),
      subject: `Nouvelle candidature : ${r.prenom ?? ""} ${r.nom ?? ""} (${r.parcours ?? ""})`,
      html,
    }),
  });

  if (!res.ok) {
    console.error("Resend:", res.status, await res.text());
    return new Response("email error", { status: 502 });
  }
  return new Response("ok");
});
