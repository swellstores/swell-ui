# Architecture

This document describes the architecture of Swell UI: where a change belongs, and what stays true after it.

## Bird's Eye View

Swell UI is one set of UI components for every Swell surface:

- checkout v2;
- the admin dashboard;
- app components inside the checkout and the dashboard;
- merchants' custom storefronts.

A host loads the kit from a CDN, configures it from JavaScript, and uses the components as HTML elements. Every value that can differ between hosts comes from a token. That is how one component looks native in every host.

## Code Map

### `tokens/`

The global groups of the token contract, in the W3C Design Tokens format (2025.10), with their dark values in `<group>.dark.json`. TOKENS.md describes the token contract and every token file, including the components' token files and `resolver.json` at the repository root.

**Architecture Invariant:** the token files (`tokens/*.json` and each component's `tokens*.json`) are the only place that defines token names, meanings and defaults. The components' CSS fallback chains, the TypeScript type of the configuration and the editor's controls are generated from them.

### `src/runtime/`

Shared by every module. It ships in `ui.js`, and every other module uses it.

- `configure` writes the host's configuration as `--swell-*` CSS variables: the primary values on the page root, and each other variant as values of the elements that carry it.
- `setTheme` switches between light, dark and the system setting.
- Provides the base element class for both kinds of components, and attaches each component's stylesheet: to the document for field components, to the shadow root for the others.
- Loads on-demand modules.

**Architecture Invariant:** references between tokens are compiled into the components' CSS as chains of fallback values, such as `var(--swell-button-color-background, var(--swell-color-accent, …))`. The runtime writes the values it is given and resolves no references.

**Architecture Invariant:** a color is written as `light-dark(light, dark)`, so switching the theme changes only `color-scheme`.

**Architecture Invariant:** the loader fetches modules from the release folder of the running base bundle, so all files on a page come from one release.

### `src/components/<module>/`

Each folder in `src/components/` is a module, and each module becomes one file on the CDN:

- `core` is the base bundle, `ui.js`, with the components every interface is built from.
- Every other module is loaded on demand.

**Architecture Invariant:** `core` imports nothing from other modules. Other modules may import `core`.

### `src/components/<module>/layout/<name>/` and `src/components/<module>/elements/<name>/`

One folder per component: the element, its styles, its story and its token files. `layout` holds the containers a page is built from, such as `<swell-section>`; `elements` holds every other component, such as `<swell-button>`.

**Architecture Invariant:** every component is a custom element named `swell-<name>`.

- A field component (input, select, textarea, checkbox, radio, switch) renders into light DOM. Its native control, label, hint and error sit next to each other in the page, so forms, `<label>`, `aria-describedby`, autofill and password managers work as with plain HTML.
- Every other component renders into shadow DOM and shows its content through slots. A button submits its form through `ElementInternals`.

**Architecture Invariant:** a component leaves its children as they are. A shadow DOM component shows them through slots; a field component builds its own markup from its attributes and has no children.

**Architecture Invariant:** every CSS selector of a field component starts with the component's tag, and the styles of every other component live in its shadow root. The rest of the page keeps the host's styles.

**Architecture Invariant:** every value that can differ between hosts comes from a `--swell-*` variable. Values that are the same on every host are constants of the component.

**Architecture Invariant:** the `variant`, `appearance` and `size` attributes change only the element they are set on. A component's CSS describes the primary look through its own tokens; the runtime supplies the values of every other variant.

**Architecture Invariant:** the base element reads each attribute, or the configured default when the element has none, and exposes it as a custom state, such as `:state(outline)` or `:state(small)`. A component's CSS styles appearances and sizes through these states.

### `custom-elements.json`

The Custom Elements Manifest is generated from `src/components/`. It is the single source for the components' TypeScript types, their React wrappers and the component reference.

### Storybook

The stories of every component. The visual check runs on them.

## Boundaries

### Host → kit

The host passes:

- its configuration, through `configure`: values of any tokens and settings for each variant, with colors for each theme;
- the theme, through `setTheme`;
- font files: the host loads them, and the configuration carries the family names;
- the variant, appearance and size of a single element, as its attributes, and the type of a status message, as its `type` attribute.

**Architecture Invariant:** hosts change how components look only through tokens and attributes. When a host needs a difference, the kit gains a token, a setting or an attribute.

### Host → app frames

The host gives `@swell/apps-sdk` two things:

- the exact kit version it loaded (`SwellUI.version`);
- its configuration and theme (`SwellUI.getConfig()`).

The frame runtime loads that same version in the app frame and calls `configure` and `setTheme` with the same values.

### Kit → editor

The checkout editor builds its controls from the token files:

- each global group becomes a section of the general settings, such as Colors and Fields;
- each element and layout component becomes its own section, such as Buttons and Sections, with its variants and settings inside;
- every color has a light and a dark value.

The editor stores concrete values. Palettes derived from a merchant's brand color are computed in the editor; the kit receives the result.

## Cross-Cutting Concerns

### Theming

Every component works in both themes. The host chooses `light`, `dark` or `auto`, which follows the system setting.

### Accessibility

Every component meets WCAG 2.2 at level AA:

- Everything works from the keyboard: Tab moves between components, Enter and Space activate them, Escape closes what is above the page.
- Focus is always visible and the same on every component: the `focus` tokens, with a contrast of at least 3:1 against the background.
- Screen readers get roles and states: `aria-invalid`, `aria-describedby` for hints and errors, `alert` and `status` for status messages.
- Text has a contrast of at least 4.5:1, interface parts at least 3:1. Tests check every `contrast` pair of the defaults; the checkout editor checks the merchant's values.
- Every target is at least 24×24px.
- In forced colors mode, components use the system colors.

### Motion

Every transition takes its duration and easing from the `motion` tokens. With reduced motion in the system settings, the kit sets every duration to zero, whatever the configuration says.

### Versioning

Versions follow SemVer.

| Release | What it contains |
|---|---|
| patch | fixes |
| minor | new components, attributes, tokens and settings, each with a default |
| major | renames and removals |

Within a major version, existing tags, attributes, events and tokens keep their names and meaning.

### Delivery

One CDN serves every host. A release folder `/<version>/` stays unchanged after it is published.
