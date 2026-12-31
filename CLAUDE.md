# Working on LIVABLE

- Before any change people will see, read [docs/design-language.md](docs/design-language.md). "Everyone can use it" applies to all of it: five age groups, first-time internet users, Hindi first, old phones, WCAG 2.2 AA as the target, and nothing that works by a gesture only.
- Say which checks were simulated and which were done with real people.
- Never invent a source, a figure, a government reply or a status.
- `backend/scripts/build_site_pages.py` writes the pages in `frontend/`; run it after a change there. Tests are in `backend/tests`.
- Add an entry to `CHANGELOG.md`, with what was not done and not checked.
