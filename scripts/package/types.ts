import { readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

type Exports = string | null | { [condition: string]: Exports };

/** Points a declaration's relative imports at `.js`, which every TypeScript setting resolves to the declaration beside it. */
export const jsSpecifiers = (declaration: string) =>
  declaration.replace(/(["'])(\.{1,2}\/[^"']+)\.ts\1/g, "$1$2.js$1");

const parse = (text: string) =>
  ts.createSourceFile(
    "file.d.ts",
    text,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS,
  );

/** A class member of the public API, by the rule `custom-elements.json` follows: neither static, protected, private nor a lifecycle callback. `#private` stays, as it keeps the class nominal. */
const isPublic = (member: ts.ClassElement) =>
  !(
    ts.getCombinedModifierFlags(member) &
    (ts.ModifierFlags.Static |
      ts.ModifierFlags.Protected |
      ts.ModifierFlags.Private)
  ) &&
  !(
    member.name &&
    ts.isIdentifier(member.name) &&
    member.name.text.endsWith("Callback")
  );

/** The declaration with only the public members of its classes. */
export function publicMembers(declaration: string): string {
  let changed = false;
  const [result] = ts.transform(parse(declaration), [
    (context) => (root) => {
      const visit = (node: ts.Node): ts.Node => {
        if (!ts.isClassDeclaration(node))
          return ts.visitEachChild(node, visit, context);
        const members = node.members.filter(isPublic);
        if (members.length === node.members.length) return node;
        changed = true;
        return context.factory.updateClassDeclaration(
          node,
          node.modifiers,
          node.name,
          node.typeParameters,
          node.heritageClauses,
          members,
        );
      };
      return ts.visitNode(root, visit) as ts.SourceFile;
    },
  ]).transformed;
  return changed ? ts.createPrinter().printFile(result!) : declaration;
}

/** Every identifier under `node`. */
function identifiers(node: ts.Node, found = new Set<string>()) {
  if (ts.isIdentifier(node)) found.add(node.text);
  ts.forEachChild(node, (child) => void identifiers(child, found));
  return found;
}

/** Every `import("./x.js").Name` under `node`, as the file and the name. */
function typeImports(node: ts.Node, found: [string, string][] = []) {
  if (
    ts.isImportTypeNode(node) &&
    ts.isLiteralTypeNode(node.argument) &&
    ts.isStringLiteral(node.argument.literal) &&
    node.qualifier
  )
    found.push([
      node.argument.literal.text,
      ts.isIdentifier(node.qualifier)
        ? node.qualifier.text
        : node.qualifier.left.getText(),
    ]);
  ts.forEachChild(node, (child) => void typeImports(child, found));
  return found;
}

/** The name a top-level statement declares, if it declares one. */
const declared = (statement: ts.Statement) =>
  ts.isVariableStatement(statement)
    ? statement.declarationList.declarations[0]?.name.getText()
    : (ts.isFunctionDeclaration(statement) ||
          ts.isClassDeclaration(statement) ||
          ts.isInterfaceDeclaration(statement) ||
          ts.isTypeAliasDeclaration(statement) ||
          ts.isEnumDeclaration(statement)) &&
        statement.name
      ? statement.name.text
      : undefined;

/**
 * The declarations a package publishes: those that `entries` hold, with every declaration they use, followed through relative imports.
 * A file nothing uses is left out, and a used file keeps only the declarations and imports it needs; an entry keeps all its declarations. Paths are relative to one root and use `/`.
 */
export function prune(
  files: Map<string, string>,
  entries: string[],
): Map<string, string> {
  const sources = new Map(
    [...files].map(([file, text]) => [file, parse(text)]),
  );
  const resolve = (file: string, specifier: string) =>
    path.posix
      .join(path.posix.dirname(file), specifier)
      .replace(/\.js$/, ".d.ts");
  /** The names wanted from each file; `*` wants all of it. */
  const wanted = new Map<string, Set<string>>(
    entries.map((file) => [file, new Set(["*"])]),
  );
  /** The statements each file keeps. */
  const kept = new Map<string, Set<ts.Statement>>();
  const want = (file: string, name: string) => {
    const names = wanted.get(file) ?? new Set();
    if (names.has(name) || names.has("*")) return false;
    wanted.set(file, names.add(name));
    return true;
  };
  for (let changed = true; changed;) {
    changed = false;
    for (const [file, names] of [...wanted]) {
      const source = sources.get(file);
      if (!source) continue;
      const all = names.has("*");
      const statements = new Set<ts.Statement>();
      const used = new Set<string>(all ? [] : names);
      const keep = (statement: ts.Statement) => {
        if (statements.has(statement)) return false;
        statements.add(statement);
        // The names an import or a re-export lists are what it brings in, not what the file uses.
        if (
          !ts.isImportDeclaration(statement) &&
          !(ts.isExportDeclaration(statement) && statement.moduleSpecifier)
        )
          identifiers(statement, used);
        for (const [specifier, name] of typeImports(statement))
          changed = want(resolve(file, specifier), name) || changed;
        return true;
      };
      for (let grew = true; grew;) {
        grew = false;
        for (const statement of source.statements) {
          const name = declared(statement);
          const link =
            ts.isImportDeclaration(statement) ||
            ts.isExportDeclaration(statement)
              ? statement
              : undefined;
          const target =
            link?.moduleSpecifier &&
            ts.isStringLiteral(link.moduleSpecifier) &&
            link.moduleSpecifier.text.startsWith(".")
              ? resolve(file, link.moduleSpecifier.text)
              : undefined;
          if (name !== undefined) {
            if (all || used.has(name)) grew = keep(statement) || grew;
          } else if (!link || !target) grew = keep(statement) || grew;
          else if (ts.isExportDeclaration(link) && !link.exportClause) {
            // `export *` passes on what is wanted.
            grew = keep(statement) || grew;
            for (const each of all ? ["*"] : names)
              changed = want(target, each) || changed;
          } else {
            const bindings = ts.isImportDeclaration(link)
              ? link.importClause?.namedBindings
              : link.exportClause;
            if (!bindings || !("elements" in bindings)) {
              // `import "./x.js"`, a namespace or a default import takes the whole file, such as its global tag names.
              grew = keep(statement) || grew;
              changed = want(target, "*") || changed;
              continue;
            }
            const elements: readonly (
              ts.ImportSpecifier | ts.ExportSpecifier
            )[] = bindings.elements;
            const needed = elements.filter(
              (element) =>
                (all && ts.isExportDeclaration(link)) ||
                used.has(element.name.text),
            );
            if (!needed.length) continue;
            grew = keep(statement) || grew;
            for (const element of needed)
              changed =
                want(
                  target,
                  (element.propertyName ?? element.name).getText(),
                ) || changed;
          }
        }
      }
      kept.set(file, statements);
    }
  }
  const result = new Map<string, string>();
  for (const [file, statements] of kept) {
    const source = sources.get(file)!;
    let whole =
      wanted.get(file)?.has("*") &&
      statements.size === source.statements.length;
    let text = "";
    for (const statement of source.statements) {
      if (!statements.has(statement)) continue;
      const clause = ts.isImportDeclaration(statement)
        ? statement.importClause
        : undefined;
      if (
        clause?.namedBindings &&
        ts.isNamedImports(clause.namedBindings) &&
        ts.isImportDeclaration(statement)
      ) {
        const names = new Set<string>();
        for (const each of statements)
          if (each !== statement) identifiers(each, names);
        const elements = clause.namedBindings.elements.filter((element) =>
          names.has(element.name.text),
        );
        whole &&= elements.length === clause.namedBindings.elements.length;
        if (elements.length)
          text += `\nimport ${clause.isTypeOnly ? "type " : ""}{ ${elements.map((element) => element.getText()).join(", ")} } from ${statement.moduleSpecifier.getText()};`;
      } else
        text += source.text.slice(statement.getFullStart(), statement.getEnd());
    }
    result.set(file, whole ? files.get(file)! : `${text.trim()}\n`);
  }
  return result;
}

/** The `types` targets of an `exports` map, paths from the package root; a `*` stands for any path. */
const typeTargets = (value: Exports, types = false): string[] =>
  typeof value === "string"
    ? types || value.endsWith(".d.ts")
      ? [path.posix.normalize(value)]
      : []
    : value === null
      ? []
      : Object.entries(value).flatMap(([key, each]) =>
          typeTargets(each, key === "types"),
        );

/** The declaration files under `dist` of the package at `root`, as paths from the root. */
const declarations = (root: string) =>
  readdirSync(path.join(root, "dist"), { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".d.ts"))
    .map((file) => path.posix.join("dist", file.split(path.sep).join("/")));

/** The declaration files of the package at `root` that its `exports` name as `types`. */
export function entryDeclarations(root: string, files = declarations(root)) {
  const { exports } = JSON.parse(
    readFileSync(path.join(root, "package.json"), "utf8"),
  ) as { exports: Exports };
  const patterns = typeTargets(exports).map(
    (target) =>
      new RegExp(
        `^${target.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace("*", ".+")}$`,
      ),
  );
  return files.filter((file) => patterns.some((pattern) => pattern.test(file)));
}

/** Rewrites the declarations under `dist/types`, then keeps under `dist` only the declarations the entries of the package at `root` use. */
export function publishDeclarations(root: string) {
  const at = (file: string) => path.join(root, file);
  const names = declarations(root);
  const files = new Map(
    names.map((name) => {
      const text = readFileSync(at(name), "utf8");
      return [
        name,
        name.startsWith("dist/types/")
          ? publicMembers(jsSpecifiers(text))
          : text,
      ];
    }),
  );
  const published = prune(files, entryDeclarations(root, names));
  for (const file of files.keys())
    if (published.has(file)) writeFileSync(at(file), published.get(file)!);
    else rmSync(at(file));
}

if (process.argv[1] === fileURLToPath(import.meta.url))
  publishDeclarations(process.argv[2] ?? ".");
