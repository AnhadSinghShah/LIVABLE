# LIVABLE Desk · private pilot

A resident reports a maintenance problem in a shared space. A staff member claims it and requests a check. Only its reporter can confirm it or reopen it. Each change appends a dated event. The queue shows how many requests await confirmation, remain active after 48 hours, or have ever been reopened. These groups overlap. They measure service within one organisation across its recorded history.

## Boundary

This is a separate WSGI application and PostgreSQL schema. The public site never calls it. No civic complaint, phone number or photo is imported. Keep it on a separate origin and private database. It has no public signup, billing, outbound messaging, emergency dispatch or production identity provider. Use synthetic examples until the partner approves data handling and access rules.

## Run a pilot

1. Install the existing backend package and its psycopg dependency. In a new, dedicated PostgreSQL 16 database, have the database owner run `desk.sql` in one transaction once. It is deliberately outside the civic migrations.
2. Give a dedicated non-owner application login membership in `desk_runtime` only. It must have no superuser, role management or RLS bypass rights. Keep its connection information in the host's secret store. Never offer direct SQL access to users. The app sets organisation and subject locally on each transaction. Anyone controlling the runtime database connection can set those values, so the authenticated app is part of the trust boundary.
3. Provision the organisation and users as the owner using stable, opaque single-sign-on subjects. Use the sample below only for an isolated demo.

```sql
INSERT INTO desk.organisation VALUES ('demo-hall','Example Hall');
INSERT INTO desk.member(org,subject,kind) VALUES
 ('demo-hall','demo-resident','resident'),
 ('demo-hall','demo-staff','staff');
```

4. Mount the following behind a production WSGI server and a trusted HTTPS single-sign-on gateway. Supply a dedicated database connection via the host's libpq settings. Configure the actual HTTPS origin and allow only that host. The gateway must authenticate every request, strip inbound identity headers and set the WSGI environment's REMOTE_USER. No HTTP identity header is read by the application. Block direct access to the server and set request size, timeout and rate limits there.

```python
import psycopg
from livable.desk import application

app = application(psycopg.connect, "https://desk.example")
```

5. Visit `/demo-hall` as each user. Use the Hindi toggle, submit a shared-area issue, claim it, ask for review, reopen once, then confirm. Deactivate departed members by setting active to false. Complete or reassign their outstanding work under supervision before offboarding. Self-service reassignment is not implemented.
6. Before real use, agree on retention and deletion, support for lost accounts or abandoned requests, audit log access, backups and incident handling. Test restore and revocation with the actual host. Run the regression suite against a disposable TEST_DATABASE_URL only. It creates a temporary pilot role and schema and removes both after the tests.

```sh
cd backend
python -m pytest -q tests/test_private_desk.py
```

## First commercial test

Start with one residence hall. Get the facilities lead to record one week of current volume, time to an acknowledged action and repeat complaints. Run a four-week pilot and compare similar weeks. Use the event timestamps for time to first action and resident confirmation. Separate unresolved work from completed work. Ask residents who abandon a report what got in their way.

Test a flat monthly fee per site with the budget owner. Ask for a paid renewal based on fewer repeat requests, fewer staff follow-ups and faster resident-confirmed fixes. No paid placement in civic results. There is no assumed price or committed customer.
