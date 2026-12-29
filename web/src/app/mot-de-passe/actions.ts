"use server";

import { redirect } from "next/navigation";

import { changerMotDePasse, utilisateurCourant } from "@/lib/auth";
import { limiteAtteinte, noterTentative } from "@/lib/securite";

export async function motDePasseAction(donnees: FormData): Promise<void> {
  const utilisateur = await utilisateurCourant();
  if (utilisateur === null) redirect("/connexion");

  const actuel = String(donnees.get("actuel") ?? "");
  const nouveau = String(donnees.get("nouveau") ?? "");
  const confirmation = String(donnees.get("confirmation") ?? "");

  if (nouveau !== confirmation) {
    redirect("/mot-de-passe?erreur=confirmation");
  }

  if (await limiteAtteinte("mot-de-passe", { maximum: 10, fenetreMinutes: 15 })) {
    redirect("/mot-de-passe?erreur=limite");
  }
  await noterTentative("mot-de-passe");

  let resultat;
  try {
    resultat = await changerMotDePasse(utilisateur.id, actuel, nouveau);
  } catch (erreur) {
    console.error("[mot-de-passe] enregistrement impossible :", erreur);
    redirect("/mot-de-passe?erreur=serveur");
  }

  if (resultat === "trop_court") {
    redirect("/mot-de-passe?erreur=court");
  }
  if (resultat === "actuel_faux") {
    redirect("/mot-de-passe?erreur=actuel");
  }
  redirect("/compte?motdepasse=change");
}
