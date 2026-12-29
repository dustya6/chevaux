export function ACompleter({ champs }: { champs: string[] }) {
  if (champs.length === 0) return null;
  return (
    <div className="notice notice--maquette" style={{ marginBottom: 18 }}>
      <p>
        <strong>Informations à compléter avant publication.</strong> Les éléments suivants ne sont
        pas encore renseignés dans le site, et une page légale ne peut pas les inventer :
      </p>
      <ul className="liste-simple">
        {champs.map((champ) => (
          <li key={champ}>{champ}</li>
        ))}
      </ul>
    </div>
  );
}
