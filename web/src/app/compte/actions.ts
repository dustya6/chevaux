"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { deconnecter, utilisateurCourant } from "@/lib/auth";
import { utiliserCodeCadeau } from "@/lib/cadeaux";
import { query } from "@/lib/db";
import { limiteAtteinte, noterTentative } from "@/lib/securite";

export async function codeCadeauAction(donnees: FormData): Promise<void> {
  const utilisateur = await utilisateurCourant();
  if (utilisateur === null) redirect("/connexion");

  if (await limiteAtteinte("code-cadeau", { maximum: 10, fenetreMinutes: 15 })) {
    redirect("/compte?erreur=cadeau-limite");
  }
  await noterTentative("code-cadeau");

  const code = String(donnees.get("code") ?? "").trim();
  let resultat;
  try {
    resultat = await utiliserCodeCadeau(utilisateur.id, code);
  } catch (erreur) {
    console.error("[compte] code cadeau impossible :", erreur);
    redirect("/compte?erreur=cadeau-serveur");
  }

  if (resultat.statut === "inconnu") redirect("/compte?erreur=cadeau-inconnu");
  if (resultat.statut === "deja_utilise") redirect("/compte?erreur=cadeau-utilise");
  if (resultat.statut === "expire") redirect("/compte?erreur=cadeau-expire");

  revalidatePath("/compte");
  revalidatePath("/courses");
  revalidatePath("/");
  redirect(`/compte?cadeau=${resultat.jours}`);
}

export async function supprimerCompteAction(donnees: FormData): Promise<void> {
  if (donnees.get("confirmation") !== "oui") {
    redirect("/compte?erreur=confirmation");
  }
  const utilisateur = await utilisateurCourant();
  if (utilisateur === null) redirect("/connexion");

  try {
    await query(`delete from jetons_connexion where email = $1`, [utilisateur.email]);
    await query(`delete from utilisateurs where id = $1`, [utilisateur.id]);
  } catch (erreur) {
    console.error("[compte] suppression impossible :", erreur);
    redirect("/compte?erreur=suppression");
  }

  await deconnecter();
  redirect("/connexion?compte=supprime");
}

export async function deconnexionAction(): Promise<void> {
  await deconnecter();
  redirect("/");
}
