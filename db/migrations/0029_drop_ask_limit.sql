-- Ask Liv was removed on 2026-12-24 (founder decision), so its daily limit (migration 0028) goes too. The table only held scrambled addresses and counts.
DROP FUNCTION ask_allow(text);
DROP TABLE ask_seen;
NOTIFY pgrst, 'reload schema';
