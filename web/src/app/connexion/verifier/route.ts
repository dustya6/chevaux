import { NextResponse } from "next/server";

import { consommerJeton } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(requete: Request): Promise<NextResponse> {
  const url = new URL(requete.url);
  const jeton = url.searchParams.get("jeton") ?? "";
  const valide = await consommerJeton(jeton);
  const cible = valide ? "/compte?bienvenue=1" : "/connexion?erreur=lien";
  return new NextResponse(null, { status: 307, headers: { location: cible } });
}
