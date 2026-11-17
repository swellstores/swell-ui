# Changelog

All notable changes to this project are documented in this file. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed

- The package is licensed under the MIT License, in LICENSE, in place of `UNLICENSED`.

## [0.1.2] - 2026-11-17

### Added

- The package carries TOKENS.md, the reference of the tokens, the settings and the configuration that README.md links to.

### Changed

- `custom-elements.json` holds only the public API of the elements: their attributes, properties, methods, events, slots, CSS parts and states, without the base classes, module helpers and private, protected or static members. It is less than half its former size.
- The TypeScript declarations hold only the public API: the element classes without their static, protected and lifecycle members, and the runtime without the internal helpers. The declarations of internal modules, which no entry reaches, are out of the package.

## [0.1.1] - 2026-11-12

### Fixed

- The package carries its build: `dist`, with the elements, the React wrappers and the types, and `custom-elements.json`. 0.1.0 was published without them.

## [0.1.0] - 2026-11-12

### Added

- The core components: badge, button, card, checkbox, chip, disclosure, divider, input, link, lookup, popover, quantity, radio, select, skeleton, status message, tabs, text, textarea and thumbnail, and `<swell-ui>`, an area of the page with values of its own.
- Design tokens with defaults, configured from JavaScript with `configure`, `setTheme`, `getConfig` and `onChange`: light and dark themes, areas of the page, and variants of the host's own.
- The package `@swell/swell-ui`: ES modules with TypeScript declarations, typed React wrappers for React 16.8 and later, of which a bundler keeps only those the host imports, each with its element, type entries for Preact, Solid, Vue and Svelte, editor data for VS Code and JetBrains, the Custom Elements Manifest and the token files.
- Lazy loading: the entry `@swell/swell-ui` holds the configuration and a loader, and each element loads the first time its tag appears on the page, also inside a shadow root passed to `load`. `load` and `ready`, also on the `SwellUI` global, preload elements and wait for them. The kit the platform serves at `/.swell/ui/v1/index.js` loads an element whose chunk a deploy removed from a fresh copy of its entry.
- `@swell/swell-ui/elements/<name>`: an entry per element, which defines it eagerly and exports its class.
- A disabled `<fieldset>` disables every field, select, radio group, quantity, button and chip inside it, which then look as with their own `disabled` attribute; a disabled chip, by its `disabled` attribute or a fieldset, fades its remove button, which takes no focus or press.
