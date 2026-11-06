import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadContract } from "./contract.ts";
import { tokenFilesOnDisk } from "./files.ts";
import { GENERATED_MODULE, generateRuntimeModule } from "./generate.ts";
import { validateContract } from "./validate.ts";
import { writeRuntimeModule } from "./vite-plugin.ts";

const root = fileURLToPath(new URL("../../", import.meta.url));
const check = process.argv.includes("--check");
const contract = loadContract(root);
const problems = validateContract(contract, tokenFilesOnDisk(root));

if (problems.length > 0) {
  for (const problem of problems) console.error(problem);
  console.error(`${problems.length} problems in the token contract`);
  process.exit(1);
}

if (check) {
  let current = "";
  try {
    current = readFileSync(path.join(root, GENERATED_MODULE), "utf8");
  } catch {
    // reported below
  }
  if (current !== generateRuntimeModule(contract)) {
    console.error(`${GENERATED_MODULE} is stale; run npm run tokens`);
    process.exit(1);
  }
} else if (writeRuntimeModule(root, contract)) {
  console.log(`wrote ${GENERATED_MODULE}`);
}

const tokens = [...contract.tokens.values()];
const global = tokens.filter((token) => token.layer === "global").length;
console.log(
  `ok: ${global} global, ${tokens.length - global} component tokens, ${contract.settings.length} settings; 2 themes checked`,
);
