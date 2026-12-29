"use server";

import { redirect } from "next/navigation";

import { demanderCode, verifierCode } from "@/lib/auth";
import { limiteAtteinte, noterTentative } from "@/lib/securite";

function adresseTransmise(email: string): string {
  return encodeURIComponent(email.trim().toLowerCase());
}

export async function demanderCodeAction(donnees: FormData): Promise<void> {
  const email = String(donnees.get("email") ?? "");
  const motif = donnees.get("motif") === "oubli" ? "&motif=oubli" : "";

  if (await limiteAtteinte("code-formulaire", { maximum: 10, fenetreMinutes: 15 })) {
    redirect(`/inscription?erreur=limite${motif}`);
  }
  await noterTentative("code-formulaire");

  let resultat;
  try {
    resultat = await demanderCode(email);
  } catch (erreur) {
    console.error("[inscription] demande de code impossible :", erreur);
    redirect(`/inscription?erreur=serveur${motif}`);
  }

  if (resultat.statut === "email_invalide") {
    redirect(`/inscription?erreur=email${motif}`);
  }
  if (resultat.statut === "trop_de_requetes") {
    redirect(`/inscription?erreur=limite${motif}`);
  }

  const adresse = adresseTransmise(email);
  if (resultat.statut === "trop_recent") {
    redirect(`/inscription?envoye=1&recent=1&email=${adresse}${motif}`);
  }
  if (resultat.code !== null) {
    redirect(`/inscription?envoye=1&email=${adresse}&maquette=${resultat.code}${motif}`);
  }
  redirect(`/inscription?envoye=1&email=${adresse}${motif}`);
}

export async function verifierCodeAction(donnees: FormData): Promise<void> {
  const email = String(donnees.get("email") ?? "");
  const code = String(donnees.get("code") ?? "");
  const adresse = adresseTransmise(email);

  if (await limiteAtteinte("code-verification", { maximum: 10, fenetreMinutes: 15 })) {
    redirect(`/inscription?erreur=limite&email=${adresse}`);
  }
  await noterTentative("code-verification");

  let resultat;
  try {
    resultat = await verifierCode(email, code);
  } catch (erreur) {
    console.error("[inscription] verification impossible :", erreur);
    redirect(`/inscription?erreur=serveur&email=${adresse}`);
  }

  if (resultat.statut === "refus") {
    redirect(`/inscription?erreur=code&email=${adresse}`);
  }
  if (resultat.premier) {
    redirect("/mot-de-passe?premier=1");
  }
  redirect("/compte?bienvenue=1");
}
