# Swell UI

Web components for Swell checkout, dashboard, apps and storefronts, styled by the host through design tokens.

The components are custom elements (`<swell-button>`, `<swell-input>`, `<swell-checkbox>`, …), so they work with any framework or none. Each host passes its own design tokens, so the same component looks native in every host.

## Background

Swell apps add their own UI to the checkout and the dashboard, and that UI has to look like the host around it. The kit gives every host and app the same components, and each host configures their look from JavaScript: a palette, fonts and sizes that everything shares, and the values of single components, with a light and a dark value for every color. [TOKENS.md](TOKENS.md) describes the tokens.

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

Configure their look once, from JavaScript:

```js
SwellUI.configure({
  primary: {
    color: { light: { accent: "#0a7c4a" } },
    button: { border: { radius: "999px" } },
  },
});
```

[TOKENS.md → Configuration](TOKENS.md#configuration) describes the configuration and the theme.

## App components

In an app frame created by `@swell/apps-sdk`, the kit is loaded with the host's configuration and theme. An app uses the elements directly, or styles its own markup with the `--swell-*` CSS variables.

## API

- Components: attributes and events are generated from the source into `custom-elements.json` (Custom Elements Manifest).
- Tokens and settings: [TOKENS.md](TOKENS.md), the files in [`tokens/`](tokens) and each component's `tokens.json`.

## Maintainers

- Vladislav Studenichnik — vladislav.studenichnik@gmail.com

## Contributing

Ask questions to the maintainers. Changes from the Swell team go through merge requests on GitLab. Each merge request keeps the invariants in [ARCHITECTURE.md](ARCHITECTURE.md) and follows [AGENTS.md](AGENTS.md).

## License

UNLICENSED. © Swell. Internal use only.
