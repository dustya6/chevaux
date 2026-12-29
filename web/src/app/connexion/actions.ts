"use server";

import { redirect } from "next/navigation";

import { demanderCode, verifierCode } from "@/lib/auth";
import { limiteAtteinte, noterTentative } from "@/lib/securite";

function adresseTransmise(email: string): string {
  return encodeURIComponent(email.trim().toLowerCase());
}

export async function demanderCodeAction(donnees: FormData): Promise<void> {
  const email = String(donnees.get("email") ?? "");
  if (await limiteAtteinte("code-formulaire", { maximum: 10, fenetreMinutes: 15 })) {
    redirect("/connexion?erreur=limite");
  }
  await noterTentative("code-formulaire");

  let resultat;
  try {
    resultat = await demanderCode(email);
  } catch (erreur) {
    console.error("[connexion] demande de code impossible :", erreur);
    redirect("/connexion?erreur=serveur");
  }

  if (resultat.statut === "email_invalide") {
    redirect("/connexion?erreur=email");
  }
  if (resultat.statut === "trop_de_requetes") {
    redirect("/connexion?erreur=limite");
  }

  const adresse = adresseTransmise(email);
  if (resultat.statut === "trop_recent") {
    redirect(`/connexion?envoye=1&recent=1&email=${adresse}`);
  }
  if (resultat.code !== null) {
    redirect(`/connexion?envoye=1&email=${adresse}&maquette=${resultat.code}`);
  }
  redirect(`/connexion?envoye=1&email=${adresse}`);
}

export async function verifierCodeAction(donnees: FormData): Promise<void> {
  const email = String(donnees.get("email") ?? "");
  const code = String(donnees.get("code") ?? "");
  const adresse = adresseTransmise(email);

  if (await limiteAtteinte("code-verification", { maximum: 10, fenetreMinutes: 15 })) {
    redirect(`/connexion?erreur=limite&email=${adresse}`);
  }
  await noterTentative("code-verification");

  let valide = false;
  try {
    valide = await verifierCode(email, code);
  } catch (erreur) {
    console.error("[connexion] verification impossible :", erreur);
    redirect(`/connexion?erreur=serveur&email=${adresse}`);
  }

  if (!valide) {
    redirect(`/connexion?erreur=code&email=${adresse}`);
  }
  redirect("/compte?bienvenue=1");
}
