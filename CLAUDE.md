# Working on LIVABLE

- Before any change people will see, read [docs/design-language.md](docs/design-language.md). "Everyone can use it" applies to all of it: five age groups, first-time internet users, Hindi first, old phones, WCAG 2.2 AA as the target, and nothing that works by a gesture only.
- Say which checks were simulated and which were done with real people.
- Never invent a source, a figure, a government reply or a status.
- `backend/scripts/build_site_pages.py` writes the pages in `frontend/`; run it after a change there. Tests are in `backend/tests`.
- Add an entry to `CHANGELOG.md`, with what was not done and not checked.

## When more than one assistant works here

- One task, one assistant, one pull request. Before you start, fetch `main` and read the open pull requests; if one already covers the task, say so and do not build it again.
- Read [docs/decisions.md](docs/decisions.md) first. Do not undo a decision, or a rule another pull request just added, without saying so in the pull request and in that file.
- Say in the pull request who asked for it, which assistant made it, what changed for a reader, and what was not checked.
- Do not merge your own work unless the owner says so. The other assistant reviews it first.
- Keep separate products out of this repository.
