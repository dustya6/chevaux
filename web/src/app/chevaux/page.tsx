import Link from "next/link";

import { AvatarCheval } from "@/components/avatar-cheval";

import { formatProbability } from "@/lib/format";
import {
  catalogueChevaux,
  chevauxFiltres,
  FILTRES_VIDES,
  nombreFiltres,
  type FiltresChevaux,
} from "@/lib/queries";

export const dynamic = "force-dynamic";

type Parametres = Record<string, string | string[] | undefined>;

function coche(params: Parametres, nom: string): boolean {
  return params[nom] === "1";
}

function lireFiltres(params: Parametres): FiltresChevaux {
  const minimum = Number.parseInt(String(params.minimum ?? "3"), 10);
  return {
    ...FILTRES_VIDES,
    pluie: coche(params, "pluie"),
    terrainHumide: coche(params, "terrainHumide"),
    terrainSec: coche(params, "terrainSec"),
    chaud: coche(params, "chaud"),
    froid: coche(params, "froid"),
    vent: coche(params, "vent"),
    courte: coche(params, "courte"),
    longue: coche(params, "longue"),
    attele: coche(params, "attele"),
    monte: coche(params, "monte"),
    petitPeloton: coche(params, "petitPeloton"),
    grosPeloton: coche(params, "grosPeloton"),
    weekEnd: coche(params, "weekEnd"),
    parisien: coche(params, "parisien"),
    jeune: coche(params, "jeune"),
    age: coche(params, "age"),
    peuCouru: coche(params, "peuCouru"),
    deferreQuatre: coche(params, "deferreQuatre"),
    deferreAnterieurs: coche(params, "deferreAnterieurs"),
    protege: coche(params, "protege"),
    favori: coche(params, "favori"),
    outsider: coche(params, "outsider"),
    driverEnVue: coche(params, "driverEnVue"),
    entraineurEnVue: coche(params, "entraineurEnVue"),
    minimum: Number.isFinite(minimum) ? minimum : 3,
  };
}

const GROUPES: { titre: string; cases: { nom: keyof FiltresChevaux; label: string }[] }[] = [
  {
    titre: "Météo",
    cases: [
      { nom: "pluie", label: "Jour de pluie (3 mm ou plus)" },
      { nom: "terrainHumide", label: "Terrain humide (20 mm sur 7 jours)" },
      { nom: "terrainSec", label: "Terrain sec (moins de 5 mm sur 7 jours)" },
      { nom: "vent", label: "Vent fort (30 km/h ou plus)" },
    ],
  },
  {
    titre: "Température",
    cases: [
      { nom: "chaud", label: "Chaleur (25 °C ou plus)" },
      { nom: "froid", label: "Froid (5 °C ou moins)" },
    ],
  },
  {
    titre: "La course",
    cases: [
      { nom: "courte", label: "Distance courte (2 200 m ou moins)" },
      { nom: "longue", label: "Distance longue (3 000 m ou plus)" },
      { nom: "attele", label: "Trot attelé" },
      { nom: "monte", label: "Trot monté" },
      { nom: "petitPeloton", label: "Petit peloton (11 partants ou moins)" },
      { nom: "grosPeloton", label: "Gros peloton (16 partants ou plus)" },
      { nom: "weekEnd", label: "Samedi ou dimanche" },
      { nom: "parisien", label: "Hippodrome parisien (Vincennes, Enghien)" },
    ],
  },
  {
    titre: "Le cheval",
    cases: [
      { nom: "jeune", label: "Jeune (5 ans ou moins)" },
      { nom: "age", label: "D'âge (9 ans ou plus)" },
      { nom: "peuCouru", label: "Peu couru (5 courses ou moins)" },
      { nom: "deferreQuatre", label: "Déferré des quatre pieds" },
      { nom: "deferreAnterieurs", label: "Déferré des antérieurs" },
      { nom: "protege", label: "Protégé aux pieds" },
    ],
  },
  {
    titre: "Le marché",
    cases: [
      { nom: "favori", label: "Favori des cotes (4/1 ou moins)" },
      { nom: "outsider", label: "Outsider (15/1 ou plus)" },
    ],
  },
  {
    titre: "Les hommes",
    cases: [
      { nom: "driverEnVue", label: "Driver en vue (15 % de victoires)" },
      { nom: "entraineurEnVue", label: "Entraîneur en vue (15 % de victoires)" },
    ],
  },
];

export default async function ChevauxPage({
  searchParams,
}: {
  searchParams: Promise<Parametres>;
}) {
  const params = await searchParams;
  const recherche =
    typeof params.q === "string" && params.q.trim().length > 0 ? params.q.trim() : null;
  const filtres = lireFiltres(params);
  const actifs = nombreFiltres(filtres);

  const catalogue = actifs === 0 ? await catalogueChevaux(recherche) : null;
  const resultat = actifs > 0 ? await chevauxFiltres(filtres, recherche) : null;
  const avecCourses = catalogue?.filter((cheval) => cheval.departs > 0).length ?? 0;

  return (
    <div className="shell">
      <div className="page-head">
        <div>
          <p className="eyebrow">Chevaux</p>
          <h1>Le catalogue</h1>
          <p className="muted small">
            {catalogue !== null
              ? `${catalogue.length} ${catalogue.length > 1 ? "chevaux affichés" : "cheval affiché"} · ${avecCourses} avec au moins une course mesurée · classement par victoires`
              : `${resultat?.chevaux.length ?? 0} chevaux sur ${resultat?.courses ?? 0} courses correspondant à tes conditions`}
          </p>
        </div>
      </div>

      <form method="get" className="card facettes">
        <input type="hidden" name="filtre" value="1" />

        <div className="facettes-recherche">
          <label htmlFor="q">Nom du cheval</label>
          <input
            id="q"
            type="search"
            name="q"
            placeholder="Nom du cheval…"
            defaultValue={recherche ?? ""}
            className="input"
          />
        </div>

        <div className="facettes-groupes">
          {GROUPES.map((groupe) => (
            <fieldset key={groupe.titre} className="facette">
              <legend>{groupe.titre}</legend>
              {groupe.cases.map((c) => (
                <label key={c.nom} className="case">
                  <input
                    type="checkbox"
                    name={c.nom}
                    value="1"
                    defaultChecked={coche(params, c.nom)}
                  />
                  <span>{c.label}</span>
                </label>
              ))}
            </fieldset>
          ))}

          <fieldset className="facette">
            <legend>Fiabilité</legend>
            <label htmlFor="minimum">Au moins</label>
            <select
              id="minimum"
              name="minimum"
              defaultValue={String(filtres.minimum)}
              className="input"
            >
              <option value="1">1 course</option>
              <option value="3">3 courses</option>
              <option value="5">5 courses</option>
              <option value="10">10 courses</option>
              <option value="20">20 courses</option>
            </select>
            <span className="small muted">dans ces conditions</span>
          </fieldset>
        </div>

        <div className="facettes-pied">
          <button type="submit" className="button">
            Enregistrer et voir les chevaux
          </button>
          <Link href="/chevaux" className="button ghost">
            Tout effacer
          </Link>
          {actifs > 0 ? (
            <span className="small muted">
              {actifs} condition{actifs > 1 ? "s" : ""} active{actifs > 1 ? "s" : ""} :{" "}
              {resultat?.libelles.join(" + ")}
            </span>
          ) : (
            <span className="small muted">
              Coche une ou plusieurs conditions pour ne garder que les courses qui leur
              ressemblent.
            </span>
          )}
        </div>
      </form>

      {catalogue !== null ? (
        catalogue.length === 0 ? (
          <div className="empty">
            <p>
              Aucun cheval ne correspond à « {recherche} ». Essaie une partie du nom, sans accent.
            </p>
          </div>
        ) : (
          <div className="card">
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Cheval</th>
                    <th className="num">Courses</th>
                    <th className="num">Victoires</th>
                    <th className="num">Podiums</th>
                    <th className="num">Taux</th>
                    <th aria-hidden="true"></th>
                  </tr>
                </thead>
                <tbody>
                  {catalogue.map((cheval) => (
                    <tr key={cheval.id_cheval} className="ligne-lien">
                      <td>
                        <span className="nom-avec-avatar">
                          <AvatarCheval nom={cheval.nom} taille={24} />
                          <Link
                            href={`/chevaux/${encodeURIComponent(cheval.id_cheval)}`}
                            className="etiree"
                          >
                            {cheval.nom}
                          </Link>
                        </span>
                      </td>
                      <td className="num">{cheval.departs}</td>
                      <td className="num">{cheval.victoires}</td>
                      <td className="num">{cheval.places}</td>
                      <td className="num">
                        {formatProbability(cheval.taux === null ? null : cheval.taux / 100)}
                      </td>
                      <td className="chev-cell" aria-hidden="true">
                        <span className="chev">›</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="small muted" style={{ margin: "10px 0 0" }}>
              Les statistiques ne comptent que les courses dont l&apos;arrivée est définitive, et
              seulement le trot. Un cheval sans course mesurée apparaît avec des compteurs à zéro.
            </p>
          </div>
        )
      ) : resultat !== null && resultat.chevaux.length > 0 ? (
        <div className="card">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Cheval</th>
                  <th className="num">Courses</th>
                  <th className="num">Victoires</th>
                  <th className="num">Podiums</th>
                  <th className="num">Taux</th>
                  <th aria-hidden="true"></th>
                </tr>
              </thead>
              <tbody>
                {resultat.chevaux.map((cheval) => (
                  <tr key={cheval.id_cheval} className="ligne-lien">
                    <td>
                      <span className="nom-avec-avatar">
                        <AvatarCheval nom={cheval.nom} taille={24} />
                        <Link
                          href={`/chevaux/${encodeURIComponent(cheval.id_cheval)}`}
                          className="etiree"
                        >
                          {cheval.nom}
                        </Link>
                      </span>
                    </td>
                    <td className="num">{cheval.courses}</td>
                    <td className="num">{cheval.victoires}</td>
                    <td className="num">{cheval.podiums}</td>
                    <td className="num">
                      {formatProbability(cheval.taux === null ? null : cheval.taux / 100)}
                    </td>
                    <td className="chev-cell" aria-hidden="true">
                      <span className="chev">›</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="small muted" style={{ margin: "10px 0 0" }}>
            Courses comptées : {resultat.courses}, triées par taux de victoire dans ces conditions,
            avec au moins {filtres.minimum} course{filtres.minimum > 1 ? "s" : ""} par cheval.
            Seules les épreuves au trot dont l&apos;arrivée est définitive sont prises en compte ; la
            météo vient du programme officiel complété par les archives Open-Meteo.
          </p>
        </div>
      ) : (
        <div className="empty">
          <p>
            Aucun cheval ne réunit {filtres.minimum} course{filtres.minimum > 1 ? "s" : ""} dans ces
            conditions. Retire une condition ou baisse le minimum.
          </p>
        </div>
      )}
    </div>
  );
}
