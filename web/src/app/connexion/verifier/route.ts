import { NextResponse } from "next/server";

import { consommerJeton } from "@/lib/auth";
import { limiteAtteinte, noterTentative } from "@/lib/securite";

export const dynamic = "force-dynamic";

export async function GET(requete: Request): Promise<NextResponse> {
  const url = new URL(requete.url);
  const jeton = url.searchParams.get("jeton") ?? "";

  if (await limiteAtteinte("verification", { maximum: 20, fenetreMinutes: 10 })) {
    return new NextResponse(null, { status: 307, headers: { location: "/connexion?erreur=limite" } });
  }
  await noterTentative("verification");

  const valide = await consommerJeton(jeton);
  const cible = valide ? "/compte?bienvenue=1" : "/connexion?erreur=lien";
  return new NextResponse(null, { status: 307, headers: { location: cible } });
}
