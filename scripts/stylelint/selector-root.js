import path from "node:path";
import stylelint from "stylelint";

const ruleName = "swell/selector-root";

const messages = stylelint.utils.ruleMessages(ruleName, {
  root: (selector, tag) =>
    `Start "${selector}" with "${tag}" for a field component or ":host" for a shadow DOM component`,
  mixed: (selector, kind) =>
    `Start "${selector}" with ${kind}, as the other selectors of this file do`,
});

/** @param {string} selector @param {string} tag */
function rootOf(selector, tag) {
  if (selector.startsWith(":host")) return ":host";
  const next = selector.charAt(tag.length);
  if (selector.startsWith(tag) && /^$|[\s:[.>+~]/.test(next)) return tag;
  return null;
}

/** @param {import("postcss").Rule} rule */
function insideKeyframes(rule) {
  for (let node = rule.parent; node; node = node.parent) {
    if (node.type === "atrule" && /keyframes$/i.test(node.name)) return true;
  }
  return false;
}

/** @type {import("stylelint").Rule} */
const rule = (primary) => (root, result) => {
  if (!primary) return;
  const file = root.source?.input.file;
  if (!file) return;
  const tag = `swell-${path.basename(path.dirname(file))}`;
  let kind = null;

  root.walkRules((node) => {
    if (insideKeyframes(node)) return;
    for (const raw of node.selectors) {
      const selector = raw.trim();
      const found = rootOf(selector, tag);
      if (!found) {
        stylelint.utils.report({
          ruleName,
          result,
          node,
          message: messages.root(selector, tag),
        });
      } else if (kind && found !== kind) {
        stylelint.utils.report({
          ruleName,
          result,
          node,
          message: messages.mixed(selector, `"${kind}"`),
        });
      } else {
        kind = found;
      }
    }
  });
};

rule.ruleName = ruleName;
rule.messages = messages;

export default stylelint.createPlugin(ruleName, rule);
