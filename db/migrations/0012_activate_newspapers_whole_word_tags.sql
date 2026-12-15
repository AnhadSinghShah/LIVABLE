-- Live smoke test passed on 2026-12-15 (GitHub Actions run 49496790246): Patrika 10,
-- Naidunia 70, Amar Ujala 14, Jagran 27 and Garhwal Post 10 items parsed.
UPDATE sources SET active = true
 WHERE slug IN ('patrika-news-sitemap', 'naidunia-news-sitemap', 'amarujala-news-sitemap',
                'jagran-news-sitemap', 'garhwalpost-rss');

-- The same run showed that substring matching tagged "भोपालगढ़" (Bhopalgarh, Rajasthan)
-- as Bhopal. Title tags now need the name as a whole word; drop earlier tags that fail it.
DELETE FROM document_places dp
 USING documents d
 WHERE dp.document_id = d.id
   AND dp.method = 'rule:title-mentions-city'
   AND d.title !~* ('(^|[^a-zA-Z0-9ऀ-ॿ])' || dp.evidence || '($|[^a-zA-Z0-9ऀ-ॿ]|वास)');
