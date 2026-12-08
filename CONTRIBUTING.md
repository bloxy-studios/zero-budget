# Contributing to ZeroBudget

Thanks for helping people build more and spend less. The most valuable contributions are **accurate,
dated pricing facts** — you don't need to write any TypeScript to make them.

## Ground rules (apply to every contribution)

1. **Official sources only for numbers.** A provider's own pricing page, docs, terms or program page.
   Blogs, Reddit, aggregators and AI answers can point you to the official page but can't be the source.
2. **Date what you read.** `retrievedAt` / `lastVerified` = the day you actually read the page.
3. **Unknown is `null`.** Never guess a quota, price or eligibility rule. Explain in `notes`.
4. **No "forever free".** Describe what the provider documents today.
5. **No affiliate or referral links**, no tracking parameters, no paid placement. Disclose any
   relationship with a provider you edit (employee, partner, investor).
6. **Never help people misrepresent themselves** or evade provider terms.

## Ways to contribute

| You want to… | Do this |
|---|---|
| Report a wrong price or quota | Open an **Incorrect pricing** issue (form asks for the official URL + date). |
| Report a hidden cost | Open a **Hidden cost** issue. |
| Add a provider / plan | Open an **Add provider** issue, or add one JSON file (below). |
| Update a credit program's eligibility | Open an **Eligibility update** issue or edit the file in `data/programs/`. |
| Improve the skill instructions | Edit `zero-budget/SKILL.md` or `zero-budget/references/*`, and add/adjust an eval case. |
| Report an agent compatibility problem | Open a **Compatibility** issue. |
| Add an evaluation case | Add a folder under `evals/dev/` (see `evals/RUBRIC.md`). |
| Improve calculations | Edit `packages/core/src/*` with tests. |

## Editing catalog data without code

Each plan is one file: `packages/provider-catalog/data/providers/<id>.json`; each credit program:
`packages/provider-catalog/data/programs/<id>.json`. The format, with comments, is in
[docs/provider-catalog.md](docs/provider-catalog.md). Editors that understand JSON Schema (VS Code etc.)
validate the file as you type because each file starts with a `$schema` line.

1. Copy an existing file in the same category and rename it to the new `id`.
2. Fill in every field from the official page; use `null` where the page is silent.
3. Add every page you used to `sources` with today's date.
4. Open a pull request. CI validates the file; a maintainer re-checks the sources before merging.

You can do all of this in the GitHub web editor — no local setup required.

## Code changes

Requirements: Node.js ≥ 20.19, pnpm 11.

```bash
pnpm install
pnpm build          # core + catalog bundle + MCP server + CLI (also refreshes the skill's script)
pnpm check          # typecheck, lint, format check, tests, catalog + skill validation
```

- Write tests first for calculation changes (`packages/core/test`). Use the fictional fixtures in
  `packages/core/test/fixtures.ts` — never real provider numbers in unit tests.
- Generated files (`schemas/`, `catalog.generated.json`, `references/catalog-snapshot.md`, the bundled
  `.mjs` files) are rebuilt by `pnpm build`; CI fails if they are stale.
- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/):
  `feat:`, `fix:`, `docs:`, `test:`, `chore:`. For catalog data use `fix(catalog): …` or `feat(catalog): …`.

## Skill changes

The skill must stay portable: only the six Agent Skills frontmatter keys, no machine-specific paths,
no dependency on the MCP server. Run `pnpm skill:validate` and, if you can,
`uvx --from skills-ref agentskills validate ./zero-budget`. If you change behaviour, run the affected
eval cases (`claude plugin eval . --case <name> --no-publish`) and note results in the PR.

## Review

Pricing PRs need one maintainer to open every cited source. Skill or engine changes need passing CI
and, for behaviour changes, eval evidence. Maintainers may ask you to split large PRs — one provider
per PR is ideal.
