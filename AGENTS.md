# AGENTS.md

Swell UI is a set of web components for every Swell surface, styled by the host through design tokens. Stack: TypeScript, native custom elements with no runtime dependencies, Vite, Storybook, Vitest in browser mode with Playwright. Node.js runs only the tooling.

- [ARCHITECTURE.md](ARCHITECTURE.md) has the code map and the invariants every change keeps. Read it before adding or moving code.
- [TOKENS.md](TOKENS.md) is the token contract.

## Commands

- Install: `npm ci`, then `npx playwright install chromium firefox webkit` for the browser tests.
- Storybook: `npm run storybook`.
- Build `dist/ui.js`: `npm run build`; generate `custom-elements.json`: `npm run analyze`. Storybook and the stories import it: `npm test`, `npm run typecheck` and `npm run storybook` generate it first; run `npm run analyze` once before calling `npx vitest` directly on a fresh clone.
- Check the token files and regenerate `src/runtime/tokens.generated.ts`: `npm run tokens`.
- Format: `npm run format`.
- The full check: `npm run check`.
- One test file: `npx vitest run --project components src/components/core/button/button.test.ts`. The token tooling runs in `--project scripts`, the stories with axe in `--project storybook`.

## Testing

- Tests sit next to the code they test, as `<name>.test.ts`.
- Each component has a generated Docs page, a Playground with controls, and an Overview built from labelled sections (`src/stories/sections.ts`) that shows every option, variant and state in both themes.
- axe-core checks every story, and every component has keyboard tests.
- The visual check of the storybook passes before a release.
- Before a release, VoiceOver in Chrome and Safari announces every message of the `Core/Status/Live` story.

## Project structure

- A basic building block of any interface goes into the `core` module, `src/components/core/`. A specialized component goes into a module named after its subject, such as `src/components/payment/`.
- Story helpers, the Storybook brands and the Introduction and Foundations pages go into `src/stories/`.
- Inside a module, each component gets a folder named after its tag without `swell-`: `src/components/core/button/`. Its option element sits in the same folder as `<name>-option.ts`, with `<name>-option.css`: `src/components/core/radio/radio-option.ts`, and its list element as `<name>-list.ts`: `src/components/core/lookup/lookup-list.ts`.

## Code style

- Make each state an attribute (`disabled`, `invalid`, `loading`, …) and style it inside the component.
- Style `<swell-text>`, the captions inside fields, plain status messages and a divider's label from the `text` tokens (`--swell-text-caption-font-size`), and other text inside a component from `font` (`--swell-font-size`). Small text without a token of its own takes `--swell-font-caption-size` or `--swell-font-footnote-size`, as the raised floating label does.
- Read each property from the component's own token (`--swell-button-color-background`, `--swell-status-padding`), and from a global token when the component has none (`--swell-focus-color`). A skeleton card reads the outline radio option's `radio.border.radius` and `radio.padding`, so it matches the option it stands in for.
- Give a property its own token when hosts change it for all instances, and an attribute when it varies per element.
- Write the values of the element without attributes; the build points each variant, size and type to its tokens.
- Style each appearance through the custom state the base element sets: `:state(outline)`.
- In a field component, start every selector with its tag (`swell-input input`), and reach the parts of a text field's shadow root through `::part()` (`swell-input::part(frame)`). Style every other component in its shadow root, starting from `:host`.
- Animate only with the `--swell-motion-*` tokens, so reduced motion turns every animation off.

Example:

```css
:host {
  display: inline-flex;
  align-items: center;
  height: var(--swell-button-height);
  padding: 0 16px;
  border: 1px solid var(--swell-button-color-border);
  border-radius: var(--swell-button-border-radius);
  font: 600 var(--swell-button-font-size) / 1 var(--swell-font-family);
  background: var(--swell-button-color-background);
  color: var(--swell-button-color-foreground);
  transition: background-color var(--swell-motion-duration-fast) var(--swell-motion-easing);
}

:host(:state(outline)) {
  background: transparent;
  color: var(--swell-button-color-accent);
}

:host(:focus-visible) {
  outline: var(--swell-focus-width) solid var(--swell-focus-color);
  outline-offset: var(--swell-focus-offset);
}

:host([disabled]) {
  opacity: 0.5;
}
```

## Git workflow

- Work on a branch and open a merge request on GitLab.
- Write commit messages as a short imperative sentence, for example `Add the invalid state to swell-input`.

## Boundaries

### Always

- Keep the invariants and the versioning rules in ARCHITECTURE.md.
- Update the documentation in the same change as the code it describes.

### Ask first

- Adding, renaming or deprecating a token, a setting or an attribute value.
- Adding a module, or moving a component between modules.
- Adding a runtime dependency.
- Changing the delivery or release setup.
