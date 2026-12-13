import { describe, expect, it } from "vitest";

import { compilesToSameOutput, MAX_COMPARED_BYTES } from "../compiledOutput";

const BUTTON = `import { cn } from "./utils";

interface ButtonProps {
  label: string;
}

export enum Tone {
  Primary = "primary",
  Danger = "danger",
}

// The default button.
export const Button = ({ label }: ButtonProps) => (
  <button className={cn("btn")}>{label}</button>
);
`;

describe("compilesToSameOutput", () => {
  it.each([
    ["an interface", BUTTON.replace("label: string;", "label: string;\n  icon?: string;")],
    [
      "a type annotation",
      BUTTON.replace("({ label }: ButtonProps)", "({ label }: Readonly<ButtonProps>)"),
    ],
    ["a type-only import", `import type { Theme } from "./theme";\n${BUTTON}`],
    [
      "a comment",
      BUTTON.replace("// The default button.", "/** The default button, used everywhere. */"),
    ],
    [
      "formatting",
      BUTTON.replace(
        "({ label }: ButtonProps) => (\n  <button",
        "({label}:ButtonProps)=>(<button",
      ).replace("</button>\n);", "</button>);"),
    ],
  ])("treats a change to %s as compiling to the same output", async (_, after) => {
    expect(await compilesToSameOutput("src/Button.tsx", BUTTON, after)).toBe(true);
  });

  it.each([
    ["a string literal", BUTTON.replace('cn("btn")', 'cn("button")')],
    ["an enum member", BUTTON.replace('Danger = "danger"', 'Danger = "error"')],
    [
      "a JSX element",
      BUTTON.replace("<button className", "<a className").replace("</button>", "</a>"),
    ],
    ["an import used only as a type", `import { Theme } from "./theme";\n${BUTTON}`],
    [
      "the order of statements",
      BUTTON.replace(
        'import { cn } from "./utils";',
        'import "./reset.css";\nimport { cn } from "./utils";',
      ),
    ],
  ])("treats a change to %s as a change", async (_, after) => {
    expect(await compilesToSameOutput("src/Button.tsx", BUTTON, after)).toBe(false);
  });

  it("treats a JSX comment as a change, since preserved JSX keeps its empty braces", async () => {
    const after = BUTTON.replace("{label}</button>", "{/* text */}{label}</button>");

    expect(await compilesToSameOutput("src/Button.tsx", BUTTON, after)).toBe(false);
  });

  it.each([
    ["a JSX import source pragma", BUTTON, `/** @jsxImportSource @emotion/react */\n${BUTTON}`],
    ["a JSX factory pragma", BUTTON, `/** @jsx h */\n${BUTTON}`],
    ["a JSX runtime pragma", BUTTON, `// @jsxRuntime classic\n${BUTTON}`],
    [
      "a Webpack magic comment",
      `export const load = () => import("./x");`,
      `export const load = () => import(/* webpackIgnore: true */ "./x");`,
    ],
    [
      "a Vite hint",
      `export const load = (name: string) => import(name);`,
      `export const load = (name: string) => import(/* @vite-ignore */ name);`,
    ],
    ["a purity annotation", BUTTON, BUTTON.replace('cn("btn")', '/* @__PURE__ */ cn("btn")')],
    [
      "a side-effect-free annotation",
      `export function f() {}`,
      `/* @__NO_SIDE_EFFECTS__ */ export function f() {}`,
    ],
  ])(
    "treats adding %s as a change, since it changes how the code compiles",
    async (_, before, after) => {
      expect(await compilesToSameOutput("src/Button.tsx", before, after)).toBe(false);
    },
  );

  it("still ignores a pragma that only moved", async () => {
    const before = `/** @jsxImportSource @emotion/react */\n${BUTTON}`;
    const after = `// The button.\n/**\n * @jsxImportSource @emotion/react\n */\n${BUTTON}`;

    expect(await compilesToSameOutput("src/Button.tsx", before, after)).toBe(true);
  });

  it("treats a file that fails to compile as changed", async () => {
    expect(
      await compilesToSameOutput("src/Button.tsx", BUTTON, `${BUTTON}\nexport const = ;`),
    ).toBe(false);
  });

  it("treats a change in a file with decorators as changed", async () => {
    const component =
      "@Component({ selector: 'app-button' })\nexport class Button { label: string = ''; }";

    expect(
      await compilesToSameOutput(
        "src/button.ts",
        component,
        component.replace("label: string", "label: String"),
      ),
    ).toBe(false);
  });

  it("treats a large file as changed", async () => {
    const large = `export const data = ${JSON.stringify("x".repeat(MAX_COMPARED_BYTES))};`;

    expect(await compilesToSameOutput("src/data.ts", large, `// note\n${large}`)).toBe(false);
  });

  it("treats a file it can't compile, like a Vue component, as changed", async () => {
    expect(await compilesToSameOutput("src/Button.vue", "<template/>", "<template />")).toBe(false);
  });

  it("compiles plain JavaScript with JSX", async () => {
    const before = "export const A = () => <div>a</div>;";

    expect(await compilesToSameOutput("src/A.js", before, `// A\n${before}`)).toBe(true);
  });
});
