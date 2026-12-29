"use server";

import { redirect } from "next/navigation";

import { demanderLien } from "@/lib/auth";

export async function demanderLienAction(donnees: FormData): Promise<void> {
  const email = String(donnees.get("email") ?? "");
  let resultat;
  try {
    resultat = await demanderLien(email);
  } catch {
    redirect("/connexion?erreur=serveur");
  }

  if (resultat.statut === "email_invalide") {
    redirect("/connexion?erreur=email");
  }
  if (resultat.statut === "trop_recent") {
    redirect("/connexion?envoye=1&recent=1");
  }
  if (resultat.lien !== null) {
    redirect(`/connexion?maquette=${encodeURIComponent(resultat.lien)}`);
  }
  redirect("/connexion?envoye=1");
}
