"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { deconnecter, simulationAbonnement, utilisateurCourant } from "@/lib/auth";
import { query } from "@/lib/db";

async function exigerCompteDeMaquette() {
  if (!(await simulationAbonnement())) {
    throw new Error("Le paiement n'est pas encore actif sur cette installation.");
  }
  const utilisateur = await utilisateurCourant();
  if (utilisateur === null) redirect("/connexion");
  return utilisateur;
}

export async function activerPremiumAction(): Promise<void> {
  const utilisateur = await exigerCompteDeMaquette();
  await query(
    `insert into abonnements (utilisateur_id, formule, origine, debut_at, fin_at, maj_at)
     values ($1, 'premium', 'maquette', now(), now() + make_interval(days => 30), now())
     on conflict (utilisateur_id) do update
     set formule = 'premium',
         origine = 'maquette',
         debut_at = now(),
         fin_at = now() + make_interval(days => 30),
         maj_at = now()`,
    [utilisateur.id],
  );
  revalidatePath("/compte");
  revalidatePath("/courses");
}

export async function revenirGratuitAction(): Promise<void> {
  const utilisateur = await exigerCompteDeMaquette();
  await query(
    `update abonnements
     set formule = 'gratuit', origine = 'maquette', fin_at = null, maj_at = now()
     where utilisateur_id = $1`,
    [utilisateur.id],
  );
  revalidatePath("/compte");
  revalidatePath("/courses");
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
