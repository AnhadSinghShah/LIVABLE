-- Machine translations of "बाल-बाल बचे" (had a narrow escape) said that people had died or were childless, among them a living MLA (seen 2026-12-29).
-- They are deleted here, and livable-translate makes them again with plainer words (UNHURT in backend/livable/translate.py).
DELETE FROM document_translations t USING documents d
 WHERE d.id = t.document_id AND t.method LIKE 'mt:%' AND d.title ~ 'बाल[[:space:]–-]*बाल[[:space:]]+बच';
