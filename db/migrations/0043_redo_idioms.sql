-- Machine translations of the last week made before the plainer wording in backend/livable/translate.py (PLAIN): "MP asked for a bribe" (the state, not a member
-- of parliament), "Digvijaya's cleanliness" (his clarification), "Love will break the hands and legs" (seen 2026-12-29). livable-translate makes them again.
DELETE FROM document_translations t USING documents d
 WHERE d.id = t.document_id AND t.method LIKE 'mt:%'
   AND coalesce(d.published_at, d.source_seen_at, d.collected_at) > now() - interval '7 days'
   AND d.title ~ '(^|[[:space:]])(एमपी|MP)[[:space:]]|को घेरा|की खैर नहीं|लव जिहादियों|की सफाई[,[:space:]]|सफाई (दी|में कहा)|दी सफाई|चीत(ा|े|ों)|खूंखार|क्या बोली सरकार';
