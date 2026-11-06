# AGENTS.md

Swell UI is a set of web components for every Swell surface, styled by the host through design tokens. Stack: TypeScript, native custom elements with no runtime dependencies, Vite, Storybook, Vitest in browser mode with Playwright. Node.js runs only the tooling.

- [ARCHITECTURE.md](ARCHITECTURE.md) has the code map and the invariants every change keeps. Read it before adding or moving code.
- [TOKENS.md](TOKENS.md) is the token contract.

## Testing

- Each component's story shows every option, variant and state in both themes.
- axe-core checks every story, and every component has keyboard tests.
- The visual check of the storybook passes before a release.

## Project structure

- A basic building block of any interface goes into the `core` module, `src/components/core/`. A specialized component goes into a module named after its subject, such as `src/components/payment/`.
- Inside a module, a container the page is built from goes into `layout/<name>/`, and every other component into `elements/<name>/`. The folder is named after the tag without `swell-`.

## Code style

- Make each state an attribute (`disabled`, `invalid`, `loading`, …) and style it inside the component.
- Style a text element from its own tokens (`--swell-caption-color-foreground`, `--swell-label-font-weight`), and text inside other elements from `font` (`--swell-font-size`).
- Read each property from the component's own token (`--swell-button-color-background`, `--swell-block-padding`), and from a global token when the component has none (`--swell-focus-color`).
- Give a property its own token when hosts change it for all instances, and an attribute when it varies per element.
- Style each appearance and size through the custom state the base element sets: `:state(outline)`, `:state(small)`.
- In a field component, start every selector with its tag (`swell-input input`). Style every other component in its shadow root, starting from `:host`.
- Animate only with the `--swell-motion-*` tokens, so reduced motion turns every animation off.

Example:

```css
:host {
  display: inline-flex;
  align-items: center;
  height: var(--swell-button-medium-height);
  padding: 0 16px;
  border: 1px solid var(--swell-button-color-border);
  border-radius: var(--swell-button-border-radius);
  font: 600 var(--swell-button-medium-font-size) / 1 var(--swell-font-family);
  background: var(--swell-button-color-background);
  color: var(--swell-button-color-foreground);
  transition: background-color var(--swell-motion-duration-fast) var(--swell-motion-easing);
}

:host(:state(outline)) {
  background: transparent;
  color: var(--swell-button-color-accent);
}

:host(:state(small)) {
  height: var(--swell-button-small-height);
  font-size: var(--swell-button-small-font-size);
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

- Adding, renaming or deprecating a token or a setting.
- Adding a module, or moving a component between modules.
- Adding a runtime dependency.
- Changing the delivery or release setup.
