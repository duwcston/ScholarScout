# Contributing

Naming conventions for branches, commits and pull requests. Types are shared across all three.

## Types

| Type | Use for |
|---|---|
| `feat` | New user-visible behavior |
| `fix` | Bug fix |
| `docs` | README, DESIGN, PRODUCT, comments only |
| `refactor` | Code change with no behavior change |
| `test` | Adding or fixing tests |
| `perf` | Performance improvement |
| `chore` | Dependencies, config, tooling |
| `ci` | GitHub Actions and deploy workflows |
| `data` | Seed data, crawler sources, SQL migrations that change content |

## Branches

`<type>/<short-kebab-description>`, lowercase, at most about 5 words. Add an issue number first when there is one.

```
feat/compare-scholarships
fix/admin-back-link-subpath
chore/upgrade-vite
data/add-japan-sources
fix/123-empty-search-results
```

Branch from `develop`, not `main`.

- `develop`: integration branch. Every PR opens against it and merges into it.
- `main`: production. Only updated by merging `develop` through a release PR.
- **Never force push to `main`** (or `develop`). Fix mistakes with a new commit or a revert.

## Commits

[Conventional Commits](https://www.conventionalcommits.org/): `<type>(<scope>): <summary>`

- Scope is optional: `search`, `admin`, `crawler`, `db`, `ui`, `deploy`.
- Summary is imperative, lowercase after the colon, no trailing period, 72 characters or fewer ("add", not "added").
- Use the body to explain why, not what. Reference issues in the footer (`Closes #123`).
- Mark breaking changes with `!` (`feat(db)!: rename intake_cycles`) and a `BREAKING CHANGE:` footer.

```
feat(search): add funding filter to facets
fix(admin): keep back link working without trailing slash
chore: upgrade dependencies
data(crawler): add DAAD list page source
```

One logical change per commit. Don't mix refactors with behavior changes.

## Pull requests

- **Base branch**: always `develop`. The only PR that targets `main` is the release PR from `develop`.
- **Title**: same format as a commit, since PRs are squash-merged and the title becomes the commit on `develop`. Example: `fix(admin): back link 404 on subpath deploy`.
- **Description**: what changed and why, how you tested it (`npm test`, `npm run e2e`, `npm run build`), and screenshots for UI changes. Link issues with `Closes #123`.
- Keep PRs small and focused. Mark unfinished work as a draft.
- Prefix the title with `WIP:` only if the PR is a draft that can't use GitHub's draft state.
- Merge only when CI is green.
