export default {
  extends: ["stylelint-config-standard"],
  plugins: ["./scripts/stylelint/selector-root.js"],
  overrides: [
    {
      files: ["src/components/**/*.css"],
      rules: { "swell/selector-root": true },
    },
  ],
};
