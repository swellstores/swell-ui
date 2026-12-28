# Changelog

All notable changes to this project are documented in this file. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.0.0] - 2026-12-28

The first stable release: from here, a tag, an attribute, an event, a token or a setting is renamed or removed only in a new major version.

### Added

- `<swell-table>`: a list of records that sorts, searches, filters, shows more and saves a CSV. One bar over the rows holds a picker of the filters, the search, and the host's own actions. A cell can hold the host's own content, an empty one shows a dash, and in a narrow place each record is a card. Its foot says how many there are, in the words of `total-label`. The parts `heading`, `row` and `cell` take the host's styles. Its tokens are `table.padding` and `table.small.padding`, each with `block` and `inline`, and `table.border.radius`.
- `<swell-stats>` and `<swell-stat>`: numbers side by side, each with its name, how it changed and a note, in one frame, or without one with `appearance="plain"`. Their tokens are `stats.border.radius` and `stats.success.color.foreground`, a change that is good news.
- `<swell-empty>`: an empty state, with an icon and what to do about it.
- The `chart` module, `@swell/swell-ui/chart`: `<swell-line-chart>`, `<swell-bar-chart>`, `<swell-donut-chart>` and `<swell-bar-list>`. Their colors are a new global group of tokens, `chart`: `chart.color.1` to `chart.color.6` for the series, and `chart.color.muted`, `border` and `background`.
- The `board` module, `@swell/swell-ui/board`: `<swell-board>`, records as cards in columns, which the user drags from one to another or moves from a card's menu. Its tokens are `board.color.background`, `board.color.border` and `board.border.radius`.
- The `calendar` module, `@swell/swell-ui/calendar`: `<swell-calendar>`, a month of items on their days, and in a narrow place a small month above a list. Its tokens are `calendar.border.radius` and `calendar.color.background`, with a fill of its own for each type of item: `calendar.success.color.background`, `warning`, `danger` and `neutral`.
- `<swell-dialog>`: a modal dialog in the middle of the window, a panel at its side with `placement="side"`, and a sheet at the bottom of a phone. Its tokens are `dialog.padding` and `dialog.backdrop.color.background`.
- `<swell-toast>`: short messages about what just happened, above an open dialog too.
- `<swell-menu>` and `<swell-menu-item>`: a list of actions and links under a button.
- `<swell-file>`: a file field that takes files from the browser's dialog and files dropped on it, and shows the picked ones. Its border under the pointer is `file.hover.color.border`.
- The types `date`, `time`, `datetime-local` and `month` of `<swell-input>`, with the browser's own picker.
- The `count` attribute of `<swell-tab>`: a quiet number after its label.
- The `css` key of `configure`: what a theme paints beyond the tokens, on the kit's elements and their parts. Only paint and type get through; [TOKENS.md → Theme CSS](TOKENS.md#theme-css) has the lists.
- CSS parts for a theme: `frame` and `list` of a select, `tab` and `chosen` of the tabs, `message` of a toast.

### Changed

- In React, a prop that goes back to `undefined` resets its property. `value`, `month`, `sort`, `name`, `type` and `label` stay as they are, as every property did until now, and booleans still turn off.
- The background and the fade of a disabled `<swell-radio-option>` in a frame are the element's own, no longer those of a box inside it. It looks the same.

### Fixed

- A token value that loads an address, such as `url()`, leaves a quote or a bracket open, or nests its brackets more than 8 deep is reported and skipped, as every value that doesn't fit its token. So is `inherit` for a color, and a font of signs, such as Webdings.
- A text field shows nothing for the value `null`, in place of the word "null".
- An input, a textarea, a lookup, a checkbox and a switch without a `label` take their name from their own `aria-label`.
- The list of a select or a lookup and the panel of a popover follow their field or trigger when it scrolls inside a shadow root.
- A popover that opens before its place in the page is drawn, such as in a slot, finds its trigger.
- The label of a tab shows the tail of a letter such as "y" in full.
- A select fits a narrow place, such as a cell of a table, and cuts its value and its label there.
- A color token takes one color: a value with `env()`, or with a length beside the color in the place of a variable, is reported and skipped.

## [0.1.5] - 2026-12-10

### Fixed

- A radio option works in a document without `ResizeObserver`, such as jsdom, where it never takes the `details-empty` state.

## [0.1.4] - 2026-12-10

### Added

- The `details-empty` state of a radio option: its `details` content has no height, margins included, such as an iframe that draws nothing.

### Fixed

- A chosen radio option whose `details` content has no height measures as one without details: it keeps no padding for them, while the content stays laid out and what overflows it, such as an iframe's last pixel, stays in view.

## [0.1.3] - 2026-11-23

### Added

- A secondary button's own colors under the pointer: `button.secondary.hover.color.background`, `foreground`, `border` and `accent`. Each defaults to the palette's color there, as before.
- `select.chevron.color.accent`, the chevron of a select. It defaults to `color.muted`, its color until now.
- The `field.invalid.focus` setting: at `focus`, a focused invalid field takes the focus ring or line of a valid one and keeps its danger border. It defaults to `danger`, the look until now.
- The `button.press` setting: at `sink`, a pressed button moves down half a pixel instead of shrinking. It defaults to `shrink`, the look until now.
- The disabled state of a field, for inputs, textareas, selects and lookups: `field.disabled.opacity`, its fade, which defaults to `control.disabled.opacity`; `field.disabled.color.background`, a fill over its own background, transparent by default; and `field.disabled.color.foreground`, its text, which defaults to `field.color.foreground`.
- A corner radius per size, `border.xsmall.radius` to `border.xlarge.radius`, each `border.radius` by default. Fields take the radius of their size, and so does every component radius that defaults to `border.radius`, such as `button.border.radius`, until a host sets that component's own.
- `button.padding`, the least side padding of a button, with a value per size: `button.xsmall.padding` to `button.xlarge.padding`. Each defaults to 0, so the sides stay half the height less 4px.
- The `select.list.appearance` setting: at `menu`, the lists of selects and lookups hold their options as rounded rows inside the list's padding, without dividers, each 4px lower than a control. It defaults to `rows`, the look until now.
- Tokens of a checkbox and a switch: `checkbox.label.font.weight` and `checkbox.label.color.foreground`, their label, which default to the base weight and `color.foreground`; `checkbox.gap`, the least space before the label, 0 by default, so it stays the text − 6px; and `checkbox.color.foreground`, the check, which defaults to `color.background`. A switch takes `switch.label.font.weight`, `switch.label.color.foreground` and `switch.gap` the same way.
- `card.padding.inline` and `card.padding.block`, the least padding of a card at its sides and at its top and bottom. Both default to 0, so the padding keeps following the text of the size.
- Measures of underlined tabs: `tabs.height`, with a value per size, `tabs.xsmall.height` to `tabs.xlarge.height`, each following the control's height of its size as the tabs did; `tabs.padding`, the side padding of a tab, and `tabs.gap`, the least space between tabs, both 0 by default, while the labels stay at least the text + 10px apart as until now; and `tabs.indicator.inset`, how far inside the chosen tab's sides its line ends, 0 by default, the first tab's line starting where the list's line does.
- `radio.label.gap`, the space between the label of a radio group and its options. It defaults to `field.label.gap`, which it took until now.
- `radio.circle.growth`, how much larger than the text the circle of a radio option is. It defaults to 6px, the circle's size until now.
- `radio.color.foreground`, the dot in a chosen circle and the check of a chosen outline option. It defaults to `color.background`, their color until now. An unchosen circle takes the fill of an outline field, `field.outline.color.background`, which is transparent by default.
- Tokens of a segmented radio group: `radio.segmented.border.radius`, the marker's radius, which defaults to `border.radius`; `radio.segmented.track.growth`, how much rounder the track is, 4px by default; `radio.segmented.color.border`, a border of the track inside its 4px around the marker, transparent by default; `radio.segmented.color.ring`, the marker's ring, which defaults to `field.color.border`; `radio.segmented.color.foreground` and `radio.segmented.font.weight`, the labels' color while not chosen and their weight, which default to `color.muted` and `font.strong.weight`.
- The `radio.segmented.width` setting: at `fit`, a segmented group is as wide as its widest option needs, its options still in equal columns. It defaults to `fill`, the whole row.
- `<swell-switch>`, a checkbox drawn as a track with a thumb, for a setting that takes effect at once. It takes the checkbox's attributes, form value and sizes, and screen readers announce it as a switch. Its track takes the field's border colors and `color.accent`; its thumb takes `switch.color.foreground`, `switch.shadow` and `switch.color.shadow`.
- `badge.padding`, the least side padding of a badge, with a value per size: `badge.xsmall.padding` to `badge.xlarge.padding`. Each defaults to 0, so the sides keep following the height.
- The `badge.filled.border` setting: at `solid`, a filled badge draws a border in `border`, its own, its variant's or its type's, as an outline badge does. It defaults to `none`, the look until now.
- The `type` attribute of a badge, `danger`, `success` or `warning`, for a status such as an order's: `badge.<type>.color.background`, `foreground` and `border`. A filled one takes a soft fill of the type's color in each theme, as a status message has, an outline one a border in it, and both keep the page's text.
- The `destructive` variant, for elements that destroy, such as a button that deletes: `color.destructive`, filled with `color.danger` and `color.background` as its text, with its colors under the pointer in `hover`. Every component that takes variants takes it, and destructive buttons are filled by default, as the `button.destructive.appearance` setting says.
- `field.error.font.weight`, the weight of the error under a field, a checkbox or a radio group and of a plain status message. It defaults to `font.strong.weight`, their weight until now.
- A button's own colors for the secondary variant: `button.secondary.color.background`, `foreground`, `border`, `accent` and `shadow`. Each defaults to the same role of `color.secondary`.
- The `button.outline.hover` setting: at `fill`, an outline button under the pointer also takes the quiet fill `color.secondary.hover.background`, as a plain button does. It defaults to `border`, the look until now.
- `color.muted`, the muted text of the page: hints, placeholders, floating labels at rest, optional markers, unchosen tabs, divider labels, and the chevron and icons of a select. It defaults to `color.secondary.foreground`, which they took until now, and `color.secondary.accent` now defaults to it. `color.secondary.foreground` keeps the text on the secondary fill: filled secondary buttons and badges, and quiet status messages.
- Colors of a button under the pointer: `button.hover.color.background`, `foreground`, `border` and `accent`. Each defaults to its color at rest.
- A variant's palette may hold its colors under the pointer, in `hover`: the kit's `color.secondary.hover.background`, `foreground`, `border` and `accent`, and `hover` in a host's own variant. A button of a variant takes them under the pointer, else its colors at rest.
- `field.padding`, the side padding of the text of a text field and of its floating label, with a value per size: `field.xsmall.padding` to `field.xlarge.padding`. Each defaults to the text size of its step, as the padding was.
- `field.label.gap`, the space between a label above a field or a radio group and the field or its options. It defaults to `field.gap`, the space before a hint or an error, so a host that sets only `field.gap` moves both.

### Changed

- A host's own variant can no longer be named `muted` or `destructive`: `color.muted` is now a color of its own, and `destructive` a variant of the kit, whose palette a host's `color.destructive` now sets for the whole page.
- Plain buttons, the options of selects and lookups, the action of a lookup and the steps of a quantity take `color.secondary.hover.background` under the pointer, which defaults to `color.secondary.background`, their fill there until now.
- The package is licensed under the MIT License, in LICENSE, in place of `UNLICENSED`.

### Fixed

- An option of a select or a lookup without a `start` no longer keeps the room of one: its label starts at the option's padding.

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
