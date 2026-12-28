# AGENTS.md

Swell UI is a set of web components for every Swell surface, styled by the host through design tokens. Stack: TypeScript, native custom elements with no runtime dependencies, Vite, Storybook, Vitest in browser mode with Playwright. Node.js runs only the tooling.

- [ARCHITECTURE.md](ARCHITECTURE.md) has the code map and the invariants every change keeps. Read it before adding or moving code.
- [TOKENS.md](TOKENS.md) is the token contract.

## Commands

- Install: `npm ci`, then `npx playwright install chromium firefox webkit` for the browser tests.
- Storybook: `npm run storybook`.
- Build the package into `dist`: `npm run build`; run the full check and pack it: `npm run release` (a release on GitHub publishes it, in the steps of [CONTRIBUTING.md → Releases](CONTRIBUTING.md#releases)); rebuild the JavaScript on every change, after one `npm run build`: `npx vite build --watch --emptyOutDir false`; generate `custom-elements.json`: `npm run analyze`. Storybook and the stories import it: `npm test`, `npm run typecheck` and `npm run storybook` generate it first; run `npm run analyze` once before calling `npx vitest` directly on a fresh clone.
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
- Inside a module, each component gets a folder named after its tag without `swell-`: `src/components/core/button/`. Its child elements sit in the same folder, each in files named after its tag without `swell-`: `src/components/core/radio/radio-option.ts` with `radio-option.css`, `src/components/core/lookup/lookup-list.ts`, `src/components/core/tabs/tab.ts`. Every other `.ts` file there is a test or a story: the loader takes each element's tag from its file name.

## Code style

- Make each state an attribute (`disabled`, `invalid`, `loading`, …) and style it inside the component.
- Style `<swell-text>` from the `text` tokens, and text inside every other component from `font`, `control` and `color`: a field's hint takes `max(12px, calc(var(--swell-control-font-size) - 1px))` and `--swell-color-secondary-foreground`.
- Derive each measure of a sized component from the height and text of its step by the rules in [ARCHITECTURE.md → Size](ARCHITECTURE.md#size): a button's icon is `calc(var(--swell-button-font-size) + 4px)`.
- Read each property from the component's own token (`--swell-button-color-background`, `--swell-chip-height`), and from a global token when the component has none (`--swell-focus-color`). A skeleton card also reads the outline radio option's `radio.border.radius`, so it matches the option it stands in for; every other component reads only its own and the global tokens.
- Take each color from a token as it is, with `var()`: a state with a color of its own reads its token (`--swell-field-hover-color-border`), and a translucent color is a token value with alpha.
- Give a property its own token when hosts change it for all instances, and an attribute when it varies per element.
- Write the values of the element without attributes; the build points each size and type to its tokens, and the runtime each variant to its palette in `color`.
- Style each appearance through the custom state the base element sets: `:state(outline)`.
- Style the disabled look from `:disabled`, which a disabled fieldset sets as the attribute does: the native control's in a field component (`swell-input:has(.swell-input-control:disabled)::part(frame)`), the host's in a form-associated one (`:host(:disabled)`).
- In a field component, start every selector with its tag (`swell-input input`), and reach the parts of a text field's shadow root through `::part()` (`swell-input::part(frame)`). Style every other component in its shadow root, starting from `:host`.
- Animate only with the `--swell-motion-*` tokens, so reduced motion turns every animation off.

Example:

```css
:host {
  display: inline-flex;
  align-items: center;
  height: var(--swell-button-height);
  padding: 0 16px;
  border: var(--swell-border-width) solid var(--swell-button-color-border);
  border-radius: var(--swell-button-border-radius);
  font: var(--swell-button-font-weight) var(--swell-button-font-size) / 1 var(--swell-font-family);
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

:host(:disabled) {
  opacity: var(--swell-control-disabled-opacity);
}
```

## Git workflow

- Work on a branch and open a pull request on GitHub.
- Write commit messages as a short imperative sentence, for example `Add the invalid state to swell-input`.

## Boundaries

### Always

- Keep the invariants and the versioning rules in ARCHITECTURE.md.
- Update the documentation in the same change as the code it describes.
- Write what the package ships for the people and agents who use the kit, with no word they can do without: README.md, TOKENS.md, CHANGELOG.md, the JSDoc of the elements and of the entry's functions, and the `$description` of each token. How the kit is built and extended goes into ARCHITECTURE.md.

### Ask first

- Adding, renaming or deprecating a token, a setting or an attribute value.
- Adding a module, or moving a component between modules.
- Adding a runtime dependency.
- Changing the delivery or release setup.
