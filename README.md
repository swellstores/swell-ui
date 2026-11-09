# Swell UI

Web components for Swell checkout, dashboard, apps and storefronts, styled by the host through design tokens.

The components are custom elements (`<swell-button>`, `<swell-input>`, `<swell-checkbox>`, …), so they work with any framework or none. They look finished with no configuration, and each host overrides the design tokens it needs, so the same component looks native in every host.

## Background

Swell apps add their own UI to the checkout and the dashboard, and that UI has to look like the host around it. The kit gives every host and app the same components, and each host configures their look from JavaScript: the values the components share, such as the palette, the font and the corner radius, and the values of single components, with a light and a dark value for any color. [TOKENS.md](TOKENS.md) describes the tokens.

## Install

Load the kit from the Swell UI CDN:

```html
<link rel="preconnect" href="https://<cdn>">
<script src="https://<cdn>/v1/ui.js"></script>
```

- `/v1/ui.js` serves the latest 1.x release.
- `/<version>/ui.js`, for example `/1.4.2/ui.js`, serves one exact release.

If a page shows a component from an on-demand module on first render, preload that module from the same release:

```html
<link rel="modulepreload" href="https://<cdn>/<version>/<module>.js">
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
SwellUI.configure({
  color: { accent: { light: "#0a7c4a", dark: "#3ecf8e" } },
  components: {
    button: { border: { radius: "12px" } },
  },
  theme: "system",
});
```

[TOKENS.md → Configuration](TOKENS.md#configuration) describes the configuration, the theme and the areas of a page that take values of their own, such as an order summary in the brand's colors (`configure(config, id)` and `<swell-ui config="id">`).

## App components

In an app frame created by `@swell/apps-sdk`, the kit is loaded with the host's configuration and theme. An app uses the elements directly, or styles its own markup with the global `--swell-*` CSS variables, such as `--swell-color-accent` and `--swell-border-radius`.

## Browser support

Swell UI runs in Chrome 125, Firefox 126, Safari 17.5 and later. The components rely on custom states (`:state()`), `light-dark()` colors, the Popover API, constructable stylesheets and `ElementInternals`.

## API

- Components: attributes and events are generated from the source into `custom-elements.json` (Custom Elements Manifest).
- Tokens and settings: [TOKENS.md](TOKENS.md), the files in [`tokens/`](tokens) and each component's `tokens.json`.

## Maintainers

- Vladislav Studenichnik — vladislav.studenichnik@gmail.com

## Contributing

Ask questions to the maintainers. Changes from the Swell team go through merge requests on GitLab. Each merge request keeps the invariants in [ARCHITECTURE.md](ARCHITECTURE.md) and follows [AGENTS.md](AGENTS.md).

## License

UNLICENSED. © Swell. Internal use only.
