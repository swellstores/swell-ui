export default {
  extends: ["stylelint-config-standard"],
  plugins: ["./scripts/stylelint/selector-root.js"],
  rules: {
    // A component's own measures are private custom properties, `--_swell-…`, as the token plugin's aliases are.
    "custom-property-pattern": "^_?[a-z][a-z0-9]*(-[a-z0-9]+)*$",
  },
  overrides: [
    {
      files: ["src/components/**/*.css"],
      rules: { "swell/selector-root": true },
    },
  ],
};
