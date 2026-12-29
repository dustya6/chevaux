#!/bin/sh
set -eu

interval="${COLLECT_INTERVAL_SECONDS:-3600}"
meteo_interval="${METEO_INTERVAL_SECONDS:-21600}"
horizon="${COLLECT_DAYS:-2}"
derniere_meteo=0

while true; do
  echo "[collecte] demarrage $(date -u +%Y-%m-%dT%H:%M:%SZ)"
  python -m hippo.cli init-db || echo "[collecte] init-db en echec"
  python -m hippo.cli ingest-day --days "$horizon" || echo "[collecte] ingest-day en echec"
  python -m hippo.cli geocode || echo "[collecte] geocode en echec"
  maintenant=$(date +%s)
  if [ $((maintenant - derniere_meteo)) -ge "$meteo_interval" ]; then
    python -m hippo.cli meteo || echo "[collecte] meteo en echec"
    derniere_meteo=$maintenant
  fi
  python -m hippo.cli pronostics || echo "[collecte] pronostics en echec"
  echo "[collecte] prochain passage dans ${interval}s"
  sleep "$interval"
done
