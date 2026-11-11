# Swell UI

Web components for Swell checkout, dashboard, apps and storefronts, styled by the host through design tokens.

The components are custom elements (`<swell-button>`, `<swell-input>`, `<swell-checkbox>`, …), so they work with any framework or none. They look finished with no configuration, and each host overrides the design tokens it needs, so the same component looks native in every host.

## Table of Contents

- [Background](#background)
- [Install](#install)
- [Usage](#usage)
- [Loading](#loading)
- [Frameworks](#frameworks)
- [Apps and storefronts](#apps-and-storefronts)
- [Browser support](#browser-support)
- [API](#api)
- [Maintainers](#maintainers)
- [Contributing](#contributing)
- [License](#license)

## Background

Swell apps add their own UI to the checkout and the dashboard, and that UI has to look like the host around it. The kit gives every host and app the same components, and each host configures their look from JavaScript: the values the components share, such as the palette, the font and the corner radius, and the values of single components, with a light and a dark value for any color. [TOKENS.md](TOKENS.md) describes the tokens.

## Install

The package is `@swell/swell-ui`. Build it in a checkout of this repository with `npm run build`, then add it to the host by path:

```sh
npm install ../swell-ui
```

A React host that adds the kit by path keeps one copy of React, since the kit's checkout has its own for its tests: in Vite, `resolve: { dedupe: ["react", "react-dom"] }`; on a React major other than the kit's, TypeScript also takes the host's React types, `paths: { "react": ["./node_modules/@types/react"] }`. The package that `npm run release` packs holds no React of its own and installs the same way: `npm install ../swell-ui/swell-swell-ui-0.1.0.tgz`.

Import the kit once. Its entry holds the configuration and the loader, which loads each element the first time its tag appears on the page ([Loading](#loading)):

```js
import { configure } from "@swell/swell-ui";
```

Each module is also an entry of its own, `@swell/swell-ui/<module>`, which defines all of that module's elements at once: `import "@swell/swell-ui/<module>";`.

Without a bundler, load the same entry as a module script; it also sets the `SwellUI` global:

```html
<script type="module" src="/node_modules/@swell/swell-ui/dist/index.js"></script>
```

## Usage

Use the elements in plain markup:

```html
<swell-button>Continue</swell-button>
<swell-button variant="secondary">Edit</swell-button>
<swell-button variant="secondary" appearance="plain" size="small">Cancel</swell-button>
```

The kit has no icon set. Put your own icon into a component's `start` or `end` slot; an `<svg>` there takes the component's icon size and the current color, so draw it with `currentColor`:

```html
<swell-input label="Address">
  <svg slot="start" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true">…</svg>
</swell-input>
```

Configure their look from JavaScript. The components follow each call, before or after they render:

```js
configure({
  color: { accent: { light: "#0a7c4a", dark: "#3ecf8e" } },
  components: {
    button: { border: { radius: "12px" } },
  },
  theme: "system",
});
```

[TOKENS.md → Configuration](TOKENS.md#configuration) describes the configuration, the theme and the areas of a page that take values of their own, such as an order summary in the brand's colors (`configure(config, id)` and `<swell-ui config="id">`).

## Loading

The entry, `dist/index.js`, holds the loader and the `SwellUI` global, and imports the configuration from a chunk. Each element is a chunk of its own in `dist/chunks/`, with a content hash in its file name, and the code several elements share sits in chunks there too. A page downloads the entry, the configuration and the chunks of the elements it renders.

- The loader watches the document: every kit element on the page when the entry runs, and every one added later, loads its chunk once.
- Until its chunk loads, a kit element is hidden and keeps its place in the layout. `<swell-ui>` shows its content all along: it renders nothing of its own.
- A component that renders kit elements in a shadow root of its own passes that root to `load`, which watches it as it watches the document:

  ```js
  SwellUI.load(this.shadowRoot);
  ```

- `load(tags)` loads elements before they appear, and `ready(tags)` waits until they are defined; `ready()` waits for every kit element on the page now. Both reject when a chunk can't load.

  ```js
  import { load, ready } from "@swell/swell-ui";

  load(["swell-button", "swell-input"]);
  await ready();
  ```

- `@swell/swell-ui/elements/<name>` defines the element `swell-<name>` as soon as it is imported, and exports its class: a host imports the elements of its first screen this way and leaves the rest to the loader. The React wrappers import their elements the same way.

  ```js
  import "@swell/swell-ui/elements/button";
  ```

- In the kit the platform serves ([Apps and storefronts](#apps-and-storefronts)), a chunk that fails to load, such as one a deploy replaced while the page was open, makes the loader import a fresh `index.js` once and load the element from it. An element that doesn't load stays undefined and the loader reports it with `console.error`; the rest of the page keeps working.

## Frameworks

The elements work in any framework, and the package carries the types and editor data for them.

- **React**, from 16.8: use the typed wrappers, which set properties and listen to the elements' events. `@swell/swell-ui/react` holds the wrappers of every module; each wrapper defines its element when it is imported, and a bundler keeps only the wrappers the host imports. A handler takes the element as `event.currentTarget`. As on a native field, `onInput` fires on every change of a field's value and `onChange` once the user commits it.

  ```jsx
  import { SwellQuantity } from "@swell/swell-ui/react";

  <SwellQuantity aria-label="Quantity" value={count} onChange={(event) => setCount(event.currentTarget.value)} />;
  ```

- **Preact, Solid, Vue and Svelte**: use the elements by their tags and add the framework's type entry to `compilerOptions.types` in `tsconfig.json`, next to the type packages listed there; it types every element's attributes, properties and events:

  ```json
  { "compilerOptions": { "types": ["@swell/swell-ui/vue"] } }
  ```

  The entries are `@swell/swell-ui/preact`, `/solid`, `/vue` and `/svelte`. The Solid and Vue entries add to the framework's own module, which TypeScript looks up from the kit's real folder, so a host that installs the kit from a local path (`file:`) sets `"preserveSymlinks": true` next to them. Vue renders the elements as custom elements when its compiler option `isCustomElement` returns `true` for tags that start with `swell-`.
- **Editors**: JetBrains IDEs read the package's `web-types.json` by themselves. VS Code reads its custom data from the workspace settings:

  ```json
  {
    "html.customData": ["./node_modules/@swell/swell-ui/dist/editors/vscode.html-custom-data.json"],
    "css.customData": ["./node_modules/@swell/swell-ui/dist/editors/vscode.css-custom-data.json"]
  }
  ```

## Apps and storefronts

The Swell platform serves the kit at `/.swell/ui/v1/index.js`, with its chunks next to it; `v1` is the major version. An app's page in a frame of the checkout or the dashboard, and a merchant's storefront, load it as a module script and use the elements by their tags:

```html
<script type="module" src="/.swell/ui/v1/index.js"></script>
<swell-text>Total</swell-text>
```

An app uses the elements directly, or styles its own markup with the global `--swell-*` CSS variables, such as `--swell-color-accent` and `--swell-border-radius`.

## Browser support

Swell UI runs in the browser, in Chrome 125, Firefox 126, Safari 17.5 and later. Importing it on a server throws, so a framework that renders on the server imports the kit in the browser only, such as with `dynamic(() => import(…), { ssr: false })` in Next.js. The components rely on custom states (`:state()`), `light-dark()` colors, the Popover API, constructable stylesheets and `ElementInternals`.

## API

- Components: their attributes, properties, events, slots, parts and states, in the package's `custom-elements.json` (Custom Elements Manifest), generated from the source.
- The entry's functions, also on the `SwellUI` global: `configure`, `setTheme`, `getConfig`, `onChange` and `version` in [TOKENS.md → Configuration](TOKENS.md#configuration), `load` and `ready` in [Loading](#loading).
- Tokens and settings: [TOKENS.md](TOKENS.md), the files in [`tokens/`](tokens) and each component's `tokens.json`.

## Maintainers

- Vladislav Studenichnik — vladislav.studenichnik@gmail.com

## Contributing

Ask questions to the maintainers. Changes from the Swell team go through merge requests on GitLab. Each merge request keeps the invariants in [ARCHITECTURE.md](ARCHITECTURE.md) and follows [AGENTS.md](AGENTS.md).

## License

UNLICENSED. © Swell. Internal use only.
