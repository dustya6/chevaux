"use server";

import { redirect } from "next/navigation";

import { demanderLien } from "@/lib/auth";
import { limiteAtteinte, noterTentative } from "@/lib/securite";

export async function demanderLienAction(donnees: FormData): Promise<void> {
  const email = String(donnees.get("email") ?? "");
  if (await limiteAtteinte("lien-formulaire", { maximum: 10, fenetreMinutes: 15 })) {
    redirect("/connexion?erreur=limite");
  }
  await noterTentative("lien-formulaire");

  let resultat;
  try {
    resultat = await demanderLien(email);
  } catch (erreur) {
    console.error("[connexion] demande de lien impossible :", erreur);
    redirect("/connexion?erreur=serveur");
  }

  if (resultat.statut === "email_invalide") {
    redirect("/connexion?erreur=email");
  }
  if (resultat.statut === "trop_de_requetes") {
    redirect("/connexion?erreur=limite");
  }
  if (resultat.statut === "trop_recent") {
    redirect("/connexion?envoye=1&recent=1");
  }
  if (resultat.statut === "envoye" && resultat.jeton !== null) {
    redirect(`/connexion?maquette=${resultat.jeton}`);
  }
  redirect("/connexion?envoye=1");
}
