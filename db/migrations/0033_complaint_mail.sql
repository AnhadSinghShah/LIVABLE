-- What LIVABLE sent to a department, so nothing is sent twice in a day and the tracking page can say when (docs/complaints.md).
CREATE TABLE civic.sends (
    kind    text NOT NULL CHECK (kind IN ('digest', 'month', 'week')),
    period  date NOT NULL,             -- the day, or the first day of the month or week
    city    text NOT NULL,
    dept    text NOT NULL,
    sent_to text NOT NULL,             -- the official address used
    codes   text[] NOT NULL DEFAULT '{}',
    sent_at timestamptz,               -- null while being sent
    PRIMARY KEY (kind, period, city, dept)
);
ALTER TABLE civic.sends ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON civic.sends FROM PUBLIC;
-- 90 days after a complaint closes its photos, the typed line, any name and any official number go; the counts stay.
ALTER TABLE civic.complaints ADD COLUMN emptied_on date;
