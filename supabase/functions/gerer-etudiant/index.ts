// Supabase Edge Function : gestion des comptes étudiants, appelée depuis l'administration.
// Seul un administrateur connecté (table public.admins) peut l'utiliser.
//
// Actions (corps JSON) :
//   { action: "ajouter", email, prenom, nom, formation_id }
//       crée le compte s'il n'existe pas (mot de passe provisoire renvoyé) et l'inscrit à la formation
//   { action: "reinitialiser", user_id }
//       génère un nouveau mot de passe provisoire pour cet étudiant
//
// Réglage : « Verify JWT » désactivé — la fonction vérifie elle-même la session de l'admin.

import { createClient } from "npm:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";

function secretKey(): string {
  try {
    const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
    if (keys && typeof keys.default === "string") return keys.default;
  } catch { /* ignore */ }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
}

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
}

// Mot de passe provisoire lisible (sans caractères ambigus)
function motDePasse(): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Méthode non autorisée" }, 405);

  const db = createClient(SUPABASE_URL, secretKey(), { auth: { persistSession: false, autoRefreshToken: false } });

  // 1. Qui appelle ? Il faut une session d'administrateur valide.
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return json({ error: "Non connecté" }, 401);
  const { data: who, error: whoErr } = await db.auth.getUser(token);
  if (whoErr || !who?.user) return json({ error: "Session invalide" }, 401);
  const { data: adm, error: admErr } = await db.from("admins").select("user_id").eq("user_id", who.user.id).maybeSingle();
  if (admErr) return json({ error: "Droits manquants pour la fonction (exécutez les « grant … to service_role » de espace.sql) : " + admErr.message }, 500);
  if (!adm) return json({ error: "Réservé aux administrateurs" }, 403);

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: "Requête invalide" }, 400); }
  const action = String(body.action ?? "");

  // 2. Ajouter un étudiant à une formation
  if (action === "ajouter") {
    const email = String(body.email ?? "").trim().toLowerCase();
    const prenom = String(body.prenom ?? "").trim().slice(0, 80);
    const nom = String(body.nom ?? "").trim().slice(0, 80);
    const formation_id = String(body.formation_id ?? "");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: "E-mail invalide" }, 400);
    if (!formation_id) return json({ error: "Formation manquante" }, 400);

    const { data: f } = await db.from("formations").select("id").eq("id", formation_id).maybeSingle();
    if (!f) return json({ error: "Formation introuvable" }, 400);

    // Le compte existe-t-il déjà ?
    let userId: string | null = null;
    for (let page = 1; page <= 20 && !userId; page++) {
      const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) return json({ error: "Lecture des comptes impossible" }, 500);
      const found = data.users.find((u) => (u.email ?? "").toLowerCase() === email);
      if (found) userId = found.id;
      if (data.users.length < 1000) break;
    }

    let password: string | null = null;
    if (!userId) {
      password = motDePasse();
      const { data, error } = await db.auth.admin.createUser({
        email, password, email_confirm: true, user_metadata: { prenom, nom, role: "etudiant" },
      });
      if (error || !data.user) return json({ error: "Création du compte impossible : " + (error?.message ?? "") }, 500);
      userId = data.user.id;
    }

    const { error: insErr } = await db.from("etudiants").upsert(
      { user_id: userId, formation_id, prenom, nom, email },
      { onConflict: "user_id,formation_id" },
    );
    if (insErr) return json({ error: "Inscription impossible : " + insErr.message }, 500);

    return json({ ok: true, user_id: userId, nouveau_compte: password !== null, mot_de_passe: password });
  }

  // 3. Nouveau mot de passe provisoire
  if (action === "reinitialiser") {
    const user_id = String(body.user_id ?? "");
    const { data: et } = await db.from("etudiants").select("user_id").eq("user_id", user_id).limit(1);
    if (!et || !et.length) return json({ error: "Étudiant introuvable" }, 404);
    const { data: isAdm } = await db.from("admins").select("user_id").eq("user_id", user_id).maybeSingle();
    if (isAdm) return json({ error: "Impossible de modifier un compte administrateur ici" }, 400);
    const password = motDePasse();
    const { error } = await db.auth.admin.updateUserById(user_id, { password });
    if (error) return json({ error: "Réinitialisation impossible : " + error.message }, 500);
    return json({ ok: true, mot_de_passe: password });
  }

  return json({ error: "Action inconnue" }, 400);
});
