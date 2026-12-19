# Contributing to pi-anthropic-computer-use

Keep changes small, targeted, and tested.

Use Bun 1.5.0 even when installing with npm. Before opening a PR:

```bash
npm ci
npm run check
npm test
npm pack --dry-run
```

`npm run check` runs strict TypeScript 7.1.2, then Bun's built-in type-aware lint and format checks.
`npm run lint:fix` applies fixes. The `.oxlintrc.json` and `.oxfmtrc.json` files configure Bun; no standalone
linter or formatter is needed.

The original explicit errors map to `prefer-const`, `typescript/consistent-type-imports`,
`typescript/no-non-null-assertion` and `typescript/no-explicit-any`. Bare Node imports, bracket access to
literal keys, control characters in regexes and empty interfaces remain allowed. The `correctness` category
alone does not cover the old recommended preset: keep the additional rules and the fixtures in `test/tooling.test.ts`
in sync. Run `bun run check` and `bun run test` after `bun install --frozen-lockfile` to check the Bun lock as well.

If behavior changes, update `README.md`, `CHANGELOG.md`, and tests.

Tests follow `#given X #when Y #then Z` naming with `// given / // when / // then` body comments.

Do not use `any`, `@ts-ignore`, or `@ts-expect-error`. Validate and narrow unknown data at boundaries.
