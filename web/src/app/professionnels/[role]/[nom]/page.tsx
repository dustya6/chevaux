import Link from "next/link";
import { notFound } from "next/navigation";

import { VerrouPage } from "@/components/reserve";
import { suisPremium } from "@/lib/premium";

import { formatProbability, formatSpecialite } from "@/lib/format";
import {
  ficheProfessionnel,
  ventilationProfessionnel,
  type Professionnel,
  type VentilationRow,
} from "@/lib/queries";

export const dynamic = "force-dynamic";

const LIBELLES: Record<Professionnel, { titre: string; singulier: string }> = {
  drivers: { titre: "Driver", singulier: "driver" },
  entraineurs: { titre: "Entraîneur", singulier: "entraîneur" },
};

function roleValide(valeur: string): valeur is Professionnel {
  return valeur === "drivers" || valeur === "entraineurs";
}

function Tableau({ lignes, entete }: { lignes: VentilationRow[]; entete: string }) {
  if (lignes.length === 0) {
    return <p className="muted small">Pas encore de course mesurée.</p>;
  }
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>{entete}</th>
            <th className="num">Courses</th>
            <th className="num">Victoires</th>
            <th className="num">Podiums</th>
            <th className="num">Taux</th>
          </tr>
        </thead>
        <tbody>
          {lignes.map((ligne) => (
            <tr key={ligne.cle}>
              <td>{entete === "Discipline" ? formatSpecialite(ligne.cle) : ligne.cle}</td>
              <td className="num">{ligne.departs}</td>
              <td className="num">{ligne.victoires}</td>
              <td className="num">{ligne.places}</td>
              <td className="num">
                {formatProbability(ligne.taux === null ? null : ligne.taux / 100)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function FicheProfessionnelPage({
  params,
}: {
  params: Promise<{ role: string; nom: string }>;
}) {
  if (!(await suisPremium())) {
    return (
      <VerrouPage
        eyebrow="Professionnels"
        titre="Fiche d'un professionnel"
        description="L'historique complet d'un driver, d'un jockey ou d'un entraîneur, avec ses résultats par hippodrome et par discipline."
        points={[
          "Historique des courses et résultats détaillés.",
          "Victoires, podiums, taux par hippodrome et par discipline.",
          "Évolution des performances dans le temps.",
        ]}
      />
    );
  }

  const { role: roleBrut, nom: nomBrut } = await params;
  if (!roleValide(roleBrut)) notFound();
  const role = roleBrut;
  const nom = decodeURIComponent(nomBrut);

  const [fiche, parHippodrome, parDiscipline] = await Promise.all([
    ficheProfessionnel(role, nom),
    ventilationProfessionnel(role, nom, "hippodrome"),
    ventilationProfessionnel(role, nom, "discipline"),
  ]);
  if (!fiche) notFound();

  const libelle = LIBELLES[role];

  return (
    <div className="shell">
      <div className="page-head">
        <div>
          <p className="eyebrow">
            <Link href={`/professionnels?role=${role}`}>{libelle.titre}s</Link>
          </p>
          <h1>{fiche.nom}</h1>
          <p className="muted small">
            {fiche.departs} courses · {fiche.victoires} victoires · {fiche.places} podiums
          </p>
        </div>
      </div>

      <div className="stats" style={{ marginBottom: 20 }}>
        <div className="stat">
          <div className="value">{fiche.departs}</div>
          <div className="label">Courses</div>
        </div>
        <div className="stat">
          <div className="value">{fiche.victoires}</div>
          <div className="label">Victoires</div>
        </div>
        <div className="stat">
          <div className="value">{formatProbability(fiche.taux / 100)}</div>
          <div className="label">Taux de victoire</div>
        </div>
        <div className="stat">
          <div className="value">{formatProbability(fiche.taux_place / 100)}</div>
          <div className="label">Taux de podium</div>
        </div>
        <div className="stat">
          <div className="value">{fiche.non_classes}</div>
          <div className="label">Non classés</div>
        </div>
      </div>

      <div className="grid cols-2">
        <div className="card">
          <h2>Par hippodrome</h2>
          <Tableau lignes={parHippodrome} entete="Hippodrome" />
        </div>
        <div className="card">
          <h2>Par discipline</h2>
          <Tableau lignes={parDiscipline} entete="Discipline" />
        </div>
      </div>

      <p className="provenance">
        Statistiques calculées sur les courses dont l&apos;arrivée est définitive, source PMU.
        Un cheval disqualifié n&apos;est pas compté comme placé, mais reste compté dans les courses.
      </p>
    </div>
  );
}
