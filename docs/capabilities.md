# Capabilities

Updated: 2026-12-14. Only items under **Done** exist in code and have passing tests.

## Done
- Database schema for sources, fetch runs, raw snapshots, documents, translations, places, place links, labels, air quality, tenders and correction history.
- Migration runner with checksum guard.
- Seed data: Bhopal and Dehradun city records (no geometry yet); 9 researched sources, all inactive.
- Schema tests (9).

## Pending (Phase 1, in order)
1. News ingestion: FPJ sitemap and GDELT adapters, snapshot store, dedupe (Stage 1).
2. Air quality: live test of OpenAQ and data.gov.in, hourly station readings (Stage 2).
3. Tenders, Hindi news with translation, Dehradun sources and gazetteer (Stage 3).
4. Ward boundaries, place and category tagging with evidence (Stage 4).
5. First dashboard: overview, feed, ward map, public sources page (Stage 5).

## Proposed (later phases)
- Event matching and timelines, semantic search, assistant (Phase 2).
- Issue tracking, satellite comparisons, tree-cover layers (Phase 3).
- Citizen submissions with privacy controls (Phase 4).
- Investigation dossiers (Phase 5).
