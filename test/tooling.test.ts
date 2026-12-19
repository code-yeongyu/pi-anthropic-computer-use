import { spawn } from "node:child_process";
import { once } from "node:events";
import { text } from "node:stream/consumers";

import { describe, expect, it } from "vitest";

// Keep deliberately invalid TypeScript out of the compiler and the published extension.
async function runBun(args: string[], input: string) {
	const child = spawn("bun", args, { timeout: 4000 });
	child.stdin.end(input);
	const [stdout, stderr] = await Promise.all([text(child.stdout), text(child.stderr), once(child, "close")]);
	return { status: child.exitCode, stdout, stderr };
}

function lint(input: string, filename: string) {
	return runBun(
		[
			"lint",
			"--no-script",
			"--type-aware",
			"--deny-warnings",
			"--format",
			"json",
			"--stdin",
			"--stdin-filename",
			filename,
		],
		input,
	);
}

describe("Bun tooling policy", () => {
	it.each([
		// The four explicit errors from the original configuration.
		["typescript(no-explicit-any)", "export type Unsafe = any;"],
		["typescript(no-non-null-assertion)", "export const read = (value?: string) => value!;"],
		["typescript(consistent-type-imports)", 'import { Stats } from "node:fs"; export type FileStats = Stats;'],
		["eslint(prefer-const)", "export function read() { let value = 5; return value; }"],
		// Representative recommended rules and project conventions.
		["eslint(eqeqeq)", "export const equal = (x: number) => x == 1;"],
		["eslint(no-var)", "export var count = 0;"],
		["eslint(no-debugger)", "export function pause() { debugger; }"],
		["eslint(no-dupe-keys)", "export const data = { x: 1, x: 2 };"],
		["eslint(no-unused-vars)", "export const last = (x: number, y: number) => y;"],
		["eslint(no-param-reassign)", "export function add(x: number) { x += 1; return x; }"],
		["eslint(prefer-template)", 'export const label = (x: number) => "value: " + x;'],
		["unicorn(prefer-number-properties)", "export const valid = isFinite(1);"],
		["typescript(prefer-optional-chain)", "export const read = (obj?: { x: number }) => obj && obj.x;"],
		["typescript(no-unnecessary-type-assertion)", "export const read = (x: number) => x as number;"],
		["typescript(ban-ts-comment)", "// @ts-ignore\nexport const ignored = true;"],
		["typescript(ban-ts-comment)", "// @ts-expect-error: even with a reason\nexport const n: number = false;"],
		["vitest(no-focused-tests)", 'import { it } from "vitest"; it.only("focused", () => true);'],
		["vitest(no-disabled-tests)", 'import { it } from "vitest"; it.skip("disabled", () => true);'],
	])("#given %s #when linting %s #then the expected rule rejects it", async (code, input) => {
		// given
		const filename = code.startsWith("vitest") ? "test/fixture.test.ts" : "src/fixture.ts";
		// when
		const result = await lint(input, filename);
		// then
		expect(result.status, result.stderr).toBe(1);
		const report: unknown = JSON.parse(result.stdout);
		expect(report).toMatchObject({
			diagnostics: expect.arrayContaining([expect.objectContaining({ code, severity: "error" })]),
		});
	});

	it("#given the four explicit exceptions #when linting #then none is rejected", async () => {
		// given
		const input = String.raw`
			import { readFile } from "fs";
			export { readFile };
			export interface Empty {}
			export const data = { ["key"]: "value" };
			export const read = (obj: Record<string, string>) => obj["key"];
			export const control = /\x1f/;
		`;
		// when
		const result = await lint(input, "src/fixture.ts");
		// then
		expect(result.status, result.stderr || result.stdout).toBe(0);
		expect(JSON.parse(result.stdout)).toMatchObject({ number_of_files: 1, diagnostics: [] });
	});

	it("#given invalid syntax #when formatting #then no replacement is emitted", async () => {
		// given
		const input = "export const broken = ;";
		// when
		const result = await runBun(["fmt", "--no-script", "--stdin-filepath", "src/fixture.ts"], input);
		// then
		expect(result.status).toBe(2);
		expect(result.stderr).toContain("Unexpected token");
		expect(result.stdout).toBe("");
	});

	it("#given unsorted imports and bad spacing #when formatting #then imports and indentation are fixed", async () => {
		// given
		const input = 'import { z } from "./z";\nimport { a } from "./a";\nexport function run(){return z(a)}';
		// when
		const result = await runBun(["fmt", "--no-script", "--stdin-filepath", "src/fixture.ts"], input);
		// then
		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).toBe(
			'import { a } from "./a";\nimport { z } from "./z";\nexport function run() {\n\treturn z(a);\n}\n',
		);
	});
});
