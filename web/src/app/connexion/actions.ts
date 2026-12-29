"use server";

import { redirect } from "next/navigation";

import { connecterParMotDePasse } from "@/lib/auth";
import { limiteAtteinte, noterTentative } from "@/lib/securite";

export async function connexionAction(donnees: FormData): Promise<void> {
  const email = String(donnees.get("email") ?? "");
  const adresse = encodeURIComponent(email.trim().toLowerCase());

  if (await limiteAtteinte("connexion", { maximum: 10, fenetreMinutes: 15 })) {
    redirect("/connexion?erreur=limite");
  }
  await noterTentative("connexion");

  const motDePasse = String(donnees.get("motdepasse") ?? "");
  let valide = false;
  try {
    valide = await connecterParMotDePasse(email, motDePasse);
  } catch (erreur) {
    console.error("[connexion] connexion impossible :", erreur);
    redirect("/connexion?erreur=serveur");
  }

  if (!valide) {
    redirect(`/connexion?erreur=identifiants&email=${adresse}`);
  }
  redirect("/compte");
}
