// Supabase Edge Function : e-mails automatiques de Congo Digital Academy.
// Appelée par des triggers Postgres (INSERT sur « inscriptions » et sur « messages »).
//  - nouvelle candidature : alerte à l'équipe + accusé de réception au candidat
//  - nouveau message      : alerte à l'équipe + accusé de réception à l'expéditeur
// Secrets (Edge Functions › Secrets) : RESEND_API_KEY, NOTIFY_EMAIL, WEBHOOK_SECRET
// Réglage : « Verify JWT » désactivé (la fonction vérifie l'en-tête x-webhook-secret).

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") ?? "";
const NOTIFY_EMAIL = Deno.env.get("NOTIFY_EMAIL") ?? "";
const WEBHOOK_SECRET = Deno.env.get("WEBHOOK_SECRET") ?? "";

const SITE = "https://congodigitalacademy.com";
const FROM = "Congo Digital Academy <notifications@congodigitalacademy.com>";
const VERT = "#0B8A4A";

function esc(v: unknown): string {
  return String(v ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function cadre(contenu: string): string {
  return `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#13241B;max-width:560px">
    <div style="height:4px;background:linear-gradient(90deg,#0B8A4A 0 33%,#F6C324 33% 66%,#D93A2F 66%)"></div>
    <div style="padding:20px 0">${contenu}</div>
    <p style="color:#5F6F66;font-size:13px;border-top:1px solid #DCE8E0;padding-top:12px">
      Congo Digital Academy · <a href="${SITE}" style="color:${VERT}">congodigitalacademy.com</a><br>
      Apprendre aujourd'hui. Innover demain. Construire le Congo.
    </p></div>`;
}

function tableau(lignes: [string, unknown][]): string {
  return `<table cellpadding="6" style="border-collapse:collapse">${lignes
    .filter(([, v]) => v !== null && v !== undefined && v !== "")
    .map(([k, v]) => `<tr><td style="color:#44554B;vertical-align:top"><b>${esc(k)}</b></td><td style="white-space:pre-wrap">${esc(v)}</td></tr>`)
    .join("")}</table>`;
}

async function envoyer(to: string, subject: string, html: string, replyTo?: string): Promise<boolean> {
  if (!to) return false;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: FROM, to: [to], subject, html, ...(replyTo ? { reply_to: replyTo } : {}) }),
  });
  if (!res.ok) console.error("Resend", res.status, await res.text());
  return res.ok;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  if (!WEBHOOK_SECRET || req.headers.get("x-webhook-secret") !== WEBHOOK_SECRET) {
    return new Response("Unauthorized", { status: 401 });
  }

  let payload: { type?: string; table?: string; record?: Record<string, unknown> };
  try { payload = await req.json(); } catch { return new Response("Bad request", { status: 400 }); }
  const r = payload.record;
  if (payload.type !== "INSERT" || !r) return new Response("ignored");
  const email = String(r.email ?? "");

  // ---------- Nouvelle candidature ----------
  if (payload.table === "inscriptions") {
    const alerte = cadre(`<h2 style="color:${VERT};margin:0 0 12px">Nouvelle candidature</h2>` +
      tableau([
        ["Nom", `${r.prenom ?? ""} ${r.nom ?? ""}`], ["E-mail", r.email], ["WhatsApp", r.whatsapp],
        ["Ville", r.ville], ["Âge", r.age], ["Parcours", r.parcours], ["Situation", r.situation], ["Motivation", r.motivation],
      ]) + `<p><a href="${SITE}/admin" style="color:${VERT}">Ouvrir l'administration</a></p>`);
    const ok = await envoyer(NOTIFY_EMAIL, `Nouvelle candidature : ${r.prenom ?? ""} ${r.nom ?? ""} (${r.parcours ?? ""})`, alerte, email || undefined);

    const accuse = cadre(`<p>Bonjour ${esc(r.prenom)},</p>
      <p>Merci pour votre candidature au parcours <b>${esc(r.parcours)}</b> de Congo Digital Academy. Nous l'avons bien reçue.</p>
      <p>Notre équipe l'étudie et revient vers vous très prochainement, par e-mail ou sur WhatsApp, pour la suite (réunion de présentation, dates de la formation).</p>
      <p>En attendant, vous pouvez découvrir le programme sur <a href="${SITE}" style="color:${VERT}">congodigitalacademy.com</a>.</p>
      <p>À très bientôt,<br><b>L'équipe Congo Digital Academy</b></p>
      <p style="color:#5F6F66;font-size:13px">Vous pouvez répondre directement à cet e-mail pour nous écrire.</p>`);
    await envoyer(email, "Nous avons bien reçu votre candidature", accuse, NOTIFY_EMAIL);
    return new Response(ok ? "ok" : "email error", { status: ok ? 200 : 502 });
  }

  // ---------- Nouveau message (formulaire « Nous écrire ») ----------
  if (payload.table === "messages") {
    const alerte = cadre(`<h2 style="color:${VERT};margin:0 0 12px">Nouveau message : ${esc(r.objet)}</h2>` +
      tableau([["Nom", r.nom], ["E-mail", r.email], ["Organisation", r.organisation], ["Objet", r.objet], ["Message", r.message]]) +
      `<p>Répondez directement à cet e-mail pour lui écrire.</p><p><a href="${SITE}/admin#messages" style="color:${VERT}">Ouvrir l'administration</a></p>`);
    const ok = await envoyer(NOTIFY_EMAIL, `Nouveau message (${r.objet ?? "contact"}) : ${r.nom ?? ""}`, alerte, email || undefined);

    const accuse = cadre(`<p>Bonjour ${esc(r.nom)},</p>
      <p>Merci pour votre message. Nous l'avons bien reçu et nous vous répondrons rapidement.</p>
      <p>À bientôt,<br><b>L'équipe Congo Digital Academy</b></p>`);
    await envoyer(email, "Nous avons bien reçu votre message", accuse, NOTIFY_EMAIL);
    return new Response(ok ? "ok" : "email error", { status: ok ? 200 : 502 });
  }

  return new Response("ignored");
});
