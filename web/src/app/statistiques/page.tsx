import Link from "next/link";

import { AvatarCheval } from "@/components/avatar-cheval";

import { formatDeferre } from "@/lib/format";
import {
  deferrageStats,
  topChevaux,
  topDrivers,
  topEntraineurs,
  type PerformerRow,
} from "@/lib/queries";

export const dynamic = "force-dynamic";

function PerformerTable({
  rows,
  firstColumn,
  linkToCheval = false,
}: {
  rows: PerformerRow[];
  firstColumn: string;
  linkToCheval?: boolean;
}) {
  if (rows.length === 0) {
    return <p className="muted small">Pas encore assez de courses collectées.</p>;
  }
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>{firstColumn}</th>
            <th className="num">Courses</th>
            <th className="num">Victoires</th>
            <th className="num">Podiums</th>
            <th className="num">Non classés</th>
            <th className="num">Taux</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={`${row.label}-${index}`}>
              <td>
                <span className="nom-avec-avatar">
                  {row.label_id ? <AvatarCheval nom={row.label} taille={24} /> : null}
                  {linkToCheval && row.label_id ? (
                    <Link href={`/chevaux/${encodeURIComponent(row.label_id)}`}>{row.label}</Link>
                  ) : (
                    <span>{row.label}</span>
                  )}
                </span>
              </td>
              <td className="num">{row.departs}</td>
              <td className="num">{row.victoires}</td>
              <td className="num">{row.places}</td>
              <td className="num">{row.non_classes}</td>
              <td className="num">
                {new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(row.taux)} %
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function ClassementsPage({
  searchParams,
}: {
  searchParams: Promise<{ min?: string }>;
}) {
  const params = await searchParams;
  const minDeparts = Number.parseInt(params.min ?? "10", 10);
  const seuil = Number.isNaN(minDeparts) || minDeparts < 1 ? 10 : minDeparts;

  const [chevaux, drivers, entraineurs, deferrage] = await Promise.all([
    topChevaux(seuil),
    topDrivers(seuil),
    topEntraineurs(seuil),
    deferrageStats(),
  ]);

  return (
    <div className="shell">
      <div className="page-head">
        <div>
          <p className="eyebrow">Statistiques</p>
          <h1>Les meilleurs, mesurés</h1>
          <p className="muted small">
            Calculé sur les courses collectées dont l&apos;arrivée est définitive. Les chevaux
            disqualifiés ne comptent pas comme placés.
          </p>
        </div>
        <form method="get" className="search-form" style={{ margin: 0 }}>
          <select name="min" defaultValue={String(seuil)} className="input" style={{ minWidth: 200 }}>
            <option value="1">Toutes les courses</option>
            <option value="5">5 courses minimum</option>
            <option value="10">10 courses minimum</option>
            <option value="20">20 courses minimum</option>
            <option value="50">50 courses minimum</option>
          </select>
          <button type="submit" className="button ghost">
            Filtrer
          </button>
        </form>
      </div>

      <section className="photo-bandeau photo-bandeau--bande">
        <img
          src="/photos/trot-piste.webp"
          alt="Trot attelé sur une piste en herbe, chevaux et sulkys en pleine action"
          width={1600}
          height={400}
          loading="lazy"
          decoding="async"
        />
        <span className="photo-credit">
          Photo : Véronique Pagnier · domaine public, recadrée ·{" "}
          <a
            href="https://commons.wikimedia.org/wiki/File:Roberty_-_Trot_Attel%C3%A9.JPG"
            target="_blank"
            rel="noreferrer"
          >
            Commons
          </a>
        </span>
      </section>

      <div className="stack">
        <div className="card">
          <h2>Chevaux les plus victorieux</h2>
          <PerformerTable rows={chevaux} firstColumn="Cheval" linkToCheval />
        </div>

        <div className="grid cols-2">
          <div className="card">
            <h2>Drivers et jockeys</h2>
            <PerformerTable rows={drivers} firstColumn="Driver" />
          </div>
          <div className="card">
            <h2>Entraîneurs</h2>
            <PerformerTable rows={entraineurs} firstColumn="Entraîneur" />
          </div>
        </div>

        <div className="card">
          <h2>Impact du déferrage</h2>
          {deferrage.length === 0 ? (
            <p className="muted small">Pas encore assez de courses de trot collectées.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Ferrure</th>
                    <th className="num">Courses</th>
                    <th className="num">Victoires</th>
                    <th className="num">Taux</th>
                  </tr>
                </thead>
                <tbody>
                  {deferrage.map((row) => (
                    <tr key={row.deferre ?? "inconnu"}>
                      <td>{formatDeferre(row.deferre)}</td>
                      <td className="num">{row.departs}</td>
                      <td className="num">{row.victoires}</td>
                      <td className="num">
                        {new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(
                          row.taux,
                        )}{" "}
                        %
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="provenance">
            Le taux brut ne prouve pas une causalité : les chevaux déferrés sont souvent engagés dans
            des courses plus relevées. Un modèle corrigera cet effet dans une prochaine étape.
          </p>
        </div>
      </div>
    </div>
  );
}
