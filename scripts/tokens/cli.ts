import { fileURLToPath } from "node:url";
import { loadContract } from "./contract.ts";
import { tokenFilesOnDisk } from "./files.ts";
import { validateContract } from "./validate.ts";

const root = fileURLToPath(new URL("../../", import.meta.url));
const contract = loadContract(root);
const problems = validateContract(contract, tokenFilesOnDisk(root));

if (problems.length > 0) {
  for (const problem of problems) console.error(problem);
  console.error(`${problems.length} problems in the token contract`);
  process.exit(1);
}

const tokens = [...contract.tokens.values()];
const global = tokens.filter((token) => token.layer === "global").length;
console.log(
  `ok: ${global} global, ${tokens.length - global} component tokens, ${contract.settings.length} settings; 2 themes checked`,
);
