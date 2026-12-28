# Architecture

This document describes the architecture of Swell UI: where a change belongs, and what stays true after it.

## Bird's Eye View

Swell UI is one set of UI components for every Swell surface:

- the checkout;
- the admin dashboard;
- app components inside the checkout and the dashboard;
- merchants' custom storefronts.

A host installs the kit as a package, configures it from JavaScript, and uses the components as HTML elements, in any framework or none. The host owns the page and its layout; the kit provides the controls, text, badges and status messages inside it. Every value that can differ between hosts comes from a token, and every token has a default, so the kit looks finished with no configuration and one component looks native in every host.

## Code Map

### `tokens/`

The global groups of the token contract, in the W3C Design Tokens format (2025.10), with their dark values in `<group>.dark.json`. TOKENS.md describes the token contract and every token file, including the components' token files and `resolver.json` at the repository root.

A token goes where its value belongs:

- **A global token** holds a value that several components share. It goes into the file of its group, and a new group gets its own file in `tokens/`. Its default references another global token, as `focus.color` → `color.accent`, or is a concrete value: a base value, or a global value that no token expresses, such as `field.ring.width`.
- **A component token** goes into the component's `tokens.json`. Its default references a global token or a token of its group, or is a value that only this component has, such as `chip.height`.
- **A dark value** goes into the dark file next to the token.
- **A state's values** go into a subgroup named after the state, listed in the group's `states`: `field.hover.color.border`, `control.disabled.opacity`.
- **An attribute value**, such as a new size, is a subgroup of the group listed in its `attributes`. **A variant** is a subgroup of `color` listed in its `attributes`, with the palette roles; a component takes the variants with `variants: true`, and its appearance setting for one sits in a subgroup named after it.
- **A setting** is added when hosts need to choose how components are built. It lists its allowed values and its default.

Within a group, each attribute value and state is a word of its own, different from the other attributes' values, the states, the parts and the properties. Each shadow has a geometry of its own. A new token, setting or attribute value has a default that leaves the look of every host unchanged, and a token or setting is marked with `$deprecated` before a major release renames or removes it ([Versioning](#versioning)).

**Architecture Invariant:** the token files (`tokens/*.json` and each component's `tokens*.json`) are the only place that defines token names, meanings and defaults. The global defaults stylesheet, the components' CSS fallback chains, the TypeScript type of the configuration, the token tables of the Storybook Docs pages and the controls of a settings editor ([Kit → editor](#kit--editor)) are generated from them.

### `src/runtime/`

Shared by every module. It ships with `core`, and every other module shares that copy.

- Adopts the global defaults into the document: the default of every global token on the page root.
- `configure` writes the host's values as `--swell-*` CSS variables on the page root, after the defaults, and the values of each area it is given an id for on every `<swell-ui config="id">`.
- Holds one configuration per page: a second copy of the kit loaded into the same page takes the configuration of the first one, with its elements, and warns in the console; the first copy's loader loads the elements. Its `configure` checks keys against the first copy's tokens and settings; its own defaults go before the first copy's, so they fill in only the tokens that copy lacks, and a setting the first copy doesn't know takes the second copy's default.
- `configure` and `setTheme` set the theme: light, dark or the system setting. Until the host sets one, the kit follows the page's `color-scheme` and writes none.
- `onChange` calls its listeners after every `configure`, the page's or an area's, and every `setTheme`; the kit's own elements and variant rules follow the configuration through it, and a host mirrors the configuration elsewhere, such as into frames, the same way.
- Provides the base element class for both kinds of components, and attaches each component's stylesheet: to the shadow root of a shadow DOM component, and to the root that holds a field component, the document or a shadow root.
- Provides the class that text fields share: an input and a textarea build the same label, hint and error, lay them out in the same shadow root, and differ in their native control and the attributes they pass to it.
- Points the colors of an element with `variant` to that palette of `color`, with one rule per variant, the kit's and the host's, in the shadow root of every component that takes variants; a configuration that adds or removes a host's variant rewrites them.
- Links a group with its child elements, such as a radio group with its options or a tab group with its tabs: a child reaches its group through its parent, and the group tells each child its state.
- Moves the focus into revealed content, such as a disclosure's or a popover's: to its first control that takes the focus, else to the content itself.
- Loads the elements (`loader.ts`): it watches the document, and each root a host passes to `load`, and imports the chunk of every undefined kit element there once, from the manifest of every module's elements; until then the element is hidden. When a chunk fails and the entry is the one the platform serves, which the loader tells by its module URL, `/.swell/ui/v<major>/index.js`, it imports a fresh copy of the entry once and loads the element through that copy's manifest; an element that doesn't load stays undefined and is reported in the console.
- Places a popup at its anchor, such as the list of a select under its field or the panel of a popover under its trigger: below the anchor, or above it when there is more room there; at the anchor's start edge, or at its end edge when the popup would leave the window there; and with the page, and any scroller in a shadow root around it, as it scrolls.
- Reads the fields of a host's records (`records.ts`), the same way in a table, a board, a calendar and a chart: a function of the record, else the field of that very name, else a path with dots.
- Finds the language of an element for its dates and numbers, the nearest `lang`, also around its shadow roots (`language.ts`), and fills in the words a host gives, such as `Move {item}` (`content.ts`).
- Turns a press into an event of the element, such as `open` (`press.ts`): once for a double click, and after every listener of the click, which may cancel it.
- Finds the item that typed letters lead to, in a select, a menu and the menu of a board's card (`search.ts`).
- Has screen readers read a message out (`announce.ts`): a status message, a toast, how many rows a table's search leaves, where a board's card went.
- Keeps the stack of the kit's open dialogs (`modals.ts`): the page behind doesn't scroll, and a toast shows its messages inside the top one, since everything outside a modal dialog is inert.

**Architecture Invariant:** references between tokens are compiled into the components' CSS as chains of fallback values that end at a global variable, or, for a global with a value per size, at its alias on the element, so the chain follows the element's size, such as `var(--swell-button-color-background, var(--swell-button-color-accent, var(--swell-color-accent)))`. The runtime writes the defaults and the page's values on the page root and an area's values on its `<swell-ui>`, and resolves no references: inside an area, a global token whose default references another one is declared again with that reference, so it follows the area's values.

**Architecture Invariant:** a color is written as `light-dark(light, dark)`, so switching the theme changes only `color-scheme`.

### `src/components/<module>/`

Each folder in `src/components/` is a module: a unit of code organisation and of the build. Every element of every module loads by its tag, wherever it comes from:

- `core` holds the components every interface is built from. Its entry, the package's main entry `@swell/swell-ui` (`index.js`), holds the loader and the `SwellUI` global and imports the runtime, which sits in a chunk of its own.
- Every other module is `@swell/swell-ui/<module>`, which defines all of its elements at once. The code that modules share goes into shared chunks, so a module carries no second copy of the runtime or of `core`.
- `board` and `calendar` hold an element each; `days.ts` and `lanes.ts` beside the calendar's work out its weeks and where its items lie.
- `chart` holds the charts. The classes they share sit beside its `index.ts`: `chart.ts` reads the records and writes names and numbers, `plot.ts` goes through the points by pointer, finger and keys, and `axes.ts` draws the axis, the names, the legend, the tip and the table of values of a line and a bar chart.
- `src/components/elements.ts` is the manifest: every module's elements by tag, each one a chunk the loader imports. The build makes it from the files, so a new element or module joins it with no change there.

**Architecture Invariant:** the entry `index.js` holds no element's code. Each element is a chunk of its own, loaded by its tag or imported eagerly through `@swell/swell-ui/elements/<name>`, and both ways share one copy of it.

**Architecture Invariant:** `core` imports no code from other modules: it reaches their elements only through the manifest, which names their chunks. Other modules may import `core`.

**Architecture Invariant:** a component that renders kit elements in its shadow root imports them, so they are defined with it. `vite.config.ts` keeps such an import in the build, as `sideEffects` in `package.json` names only files in `dist/`.

### `src/components/<module>/<name>/`

One folder per component, named after its tag without `swell-`: the element, its styles, its story, its tests and its token files.

**Architecture Invariant:** every component is a custom element named `swell-<name>`, defined in a file named `<name>.ts`: the manifest takes each element's tag from its file name. A component whose children are elements of their own keeps them in its folder, with its token group.

The names of child elements follow the component's: the options of a choice are `swell-<name>-option`, as `swell-radio-option`, and the listbox that holds a field's options is `swell-<name>-list`, as `swell-lookup-list`. A child takes another name when it reads better for what it is, as `swell-tab` in `swell-tabs`.

- A field component (input, textarea, lookup, checkbox, switch, file) renders into light DOM. Its native control, label, hint and error sit next to each other in the page, so forms, `<label>`, `aria-describedby`, autofill and password managers work as with plain HTML. A text field also has a shadow root that only lays them out: the label above the field, the frame that draws the field around the native control, and the hint and error under it. A lookup is an input with a list of suggestions: it extends the input and takes the input's stylesheet with its own tag. A switch is a checkbox drawn as a track with a thumb: it extends the checkbox the same way and gives its native control `role="switch"`. A file field lays its native file input, unseen, over the area it draws, and shows the files that input holds.
- Every other component renders into shadow DOM and shows its content through slots. A menu is a popover that holds a list of items: it extends the popover. A button, a radio group, a select and a quantity take part in their form through `ElementInternals`; a chip is form-associated too, with no value, so a disabled fieldset disables it. A select with `autocomplete` also keeps a hidden native select with its options in its shadow root, which the browser's autofill fills.
- `swell-ui` renders nothing and keeps the layout of its content: it marks the area of the page that its configuration applies to.
- The `hidden` attribute hides every component, as it hides a native element, whatever display the component's own styles give it.

**Architecture Invariant:** an interactive component is disabled by its `disabled` attribute or by a disabled `<fieldset>` around it, as a native control is, and looks and acts the same either way: a field component through its native control, a form-associated component through `formDisabledCallback` and its own `:disabled`. A link, a tab, a disclosure, a popover and a menu navigate or reveal content, as an anchor and `<details>` do, and a fieldset leaves them as they are.

**Architecture Invariant:** a component leaves its children as they are. A shadow DOM component shows them through slots; a field component builds its own markup from its attributes, and a text field keeps the host's `start` and `end` children next to its own markup and shows them through slots. A lookup keeps its list and its action the same way, and gives the list the id and the name its input refers to.

**Architecture Invariant:** what an attribute can't hold, an array or a function, is a property only: `rows` of a table and a chart, `items` of a board and a calendar. They hold a host's records, which an element reads and leaves as they are; an attribute, such as `category`, names the field to read. Every text an element says by itself is an attribute, `<what>-label` or `empty`, with an English default.

**Architecture Invariant:** every CSS selector of a field component starts with the component's tag, including the rules for the parts of a text field's shadow root, such as `swell-input::part(frame)`, and the styles of every other component live in its shadow root. The rest of the page keeps the host's styles.

**Architecture Invariant:** every value that can differ between hosts comes from a `--swell-*` variable. Values that are the same on every host are constants of the component.

**Architecture Invariant:** every color a component draws is the value of a token as it is. A component's CSS takes each color from a token with `var()`; a color of a state, such as the border of a field under the pointer, is a token of its own, and a translucent color is a token value with alpha.

**Architecture Invariant:** the `variant`, `appearance`, `size` and `type` attributes change only the element they are set on; an element of the same kind inside it keeps its own values. The options of a radio group, a select and a lookup, and the tabs of a tab group, are parts of their group and take its size. A component's CSS reads the values of the element without attributes; the build adds, for each value of `size` and `type` its group lists, the rule that points the element to that value's tokens, and the runtime adds, for each variant, the rule that points its colors to the variant's palette.

**Architecture Invariant:** the base element reads the `appearance` attribute, or the appearance setting of the element's variant when it has none, and exposes it as a custom state, such as `:state(outline)`; an element's attribute may also take values its setting leaves out, such as the radio's `segmented`; a radio option and a tab read them from their group; a field component and a select expose their label position the same way, as `:state(floating)`. A component's CSS styles appearances through these states.

### `custom-elements.json`

The Custom Elements Manifest is generated from `src/components/` and the text field class in `src/runtime/`, which the text fields inherit their properties from. It holds the public API of the elements only: the base classes, the helpers a module exports, and static, private and protected members stay out. The build generates from it the React wrappers, the type entries of the other frameworks and the editor data, and ships it in the package; Storybook builds the component reference from it.

### `src/react/`

The factory of the React wrappers, which works in every React version from 16.8: a wrapper sets its element's writable properties, which the build lists from the manifest, and `hidden` and `inert`; writes `className` as `class`, ARIA and data booleans as text, and other booleans as an attribute present or absent; writes every other prop as an attribute; resets a property whose prop goes back to `undefined`, except those the user changes, `value`, `month` and `sort`, and those that hold a text of a field, a button or a tab, `name`, `type` and `label`; listens to the element's events through handler props, such as `onToggle`; and leaves `children` to React, which renders them.

The build generates a wrapper module for each element, which imports only that element's eager entry, and the `react` entry, which re-exports every wrapper.

**Architecture Invariant:** the wrappers and the `react` entry have no side effects of their own, and `sideEffects` in `package.json` names every other JavaScript file in `dist/`: the entries, the elements' eager entries and the chunks, which define elements and adopt styles when they are imported. A host's bundler keeps the wrappers the host imports, with their elements, and leaves out the rest.

### Storybook

The stories of every component; the visual check runs on them. The sidebar starts with Introduction and Foundations (the global tokens), then one root per module, named after its folder in `src/components/`. Every component has a Docs page generated from `custom-elements.json` and its `tokens.json`, a Playground, an Overview and its special cases. The toolbar chooses the theme, the brand configuration and the text direction.

### `scripts/`

The build tooling, run by Node:

- `scripts/tokens/` loads the token files through `resolver.json` and checks the contract: names, references, attribute values, states, variants, shadows, settings and the file list. It generates `src/runtime/tokens.generated.ts`: the global defaults stylesheet, the lists of tokens, settings, attribute values and states, the components that take variants with the colors they draw, and the TypeScript type of the configuration.
- Its Vite plugin rewrites each component stylesheet: every component token is read through an alias declared on the element, with one rule per attribute value, so an attribute changes only its element. A child element's stylesheet, such as an option's, reads the globals with a value per size, such as `control.height` and `border.radius`, through the aliases its group declares, so the options take the group's size. A component token without values per size of its own whose default is a global with a value per size, such as `button.border.radius` → `border.radius`, reads that global through its alias, so it follows the element's size too; a host that sets the component token gets it at every size. It stops a stylesheet that computes a color, with `color-mix()` or a relative color. Only `npm run tokens` writes the generated module: a build stops when the module is stale, and the dev server warns.
- `scripts/package/` completes the package after the Vite build: it generates the React wrappers, the type entries for Preact, Solid, Vue and Svelte and the editor data for VS Code and JetBrains from `custom-elements.json`, where an attribute takes the type of the property of its name, so `category` takes a function too (`editors.ts`); points the declarations' imports at `.js` and keeps in them only the public API: the classes without their static, protected, private and lifecycle members, and only the declarations that the `types` of the package's entries use, so a declaration file nothing uses stays out. It checks that the package holds every file its `exports` name and an eager entry for every element, that the entries' declarations compile, and that a host which bundles one React wrapper gets that wrapper's element alone, with the elements in its shadow root.
- `scripts/stylelint/` holds the rule that starts every selector of a component stylesheet with its tag or with `:host`.

## Boundaries

### Host → kit

The host passes:

- its configuration, through `configure`: values of any tokens and settings, with colors for each theme, and the palettes of its own variants;
- the values of an area of the page, such as an order summary in the brand's colors: tokens and a theme, through `configure(config, id)`, applied inside `<swell-ui config="id">`;
- the theme, through `configure` or `setTheme`;
- font files: the host loads them, and the configuration carries the family names;
- the variant, appearance, size, type and shape of a single element, as its attributes;
- the CSS of a theme that goes beyond the tokens, such as a merchant's, through the `css` key of `configure`.

**Architecture Invariant:** hosts change how components look only through tokens, attributes and a theme's `css`. When a host needs a difference, the kit gains a token, a setting, an attribute or an attribute value; `css` is for a theme that others write, which no list of tokens foresees.

**Architecture Invariant:** `css` comes from people the page doesn't know, through a host that may frame it, so it can only paint. `src/runtime/theme-css.ts` lets the browser parse it and takes everything out of the parsed rules that isn't on its lists: the kit's elements by name (`TAGS`), but not `swell-ui`, whose type and color the host's own words take, and their parts, and the attributes and states of a look. `src/runtime/theme-values.ts` lists the properties, each with a check of what it takes. What the browser reads is first cleared of comments, escapes and unquoted addresses, so its brackets can be counted: some thousand in each other end the page in the browser's own parser. After that text is never cut or joined, and the sheet on the page is cleaned itself, not made from a text that was. A value stays whole only with every quote and bracket closed, as Chromium prints an open one as it stands and reads the rest of the rule into it. A property goes on the list only when it can't take an element away, move it over another, keep a press from it or strike out what it holds; in a state that a press goes through, only when it can't change a size or a corner; an attribute only when it says nothing of what the page holds. A check says what a value may be, never what it may not: a keyword, a length in `px` or `rem` within a limit, a color or a gradient by how they're written, as the browser takes anything with `var()` or `env()` for one. So what CSS learns next stays out until someone adds it. The limits come from what a value can hide or stop: a border 400px wide takes the presses of what's around it, a shadow covers the price beside it, any element can lie over the next one while it fades or is under the pointer, a percentage of corners cuts the words of a dialog, seven gradients with hard edges write "PAID" over "Unpaid", a tile of 9px by 2px puts a minus before a price, and WebKit freezes at a gradient that repeats from far away. So a gradient is one, smooth, and covers its element. `BOXES`, `ROUND` and `GROUNDS` name the elements that may take more, so a new element takes the least; `HOLDERS` names the ones without a ground of their own around the host's words, which take no color or type. A browser can also print what it doesn't list: WebKit does so with `-webkit-line-clamp`, so the text of a cleaned rule is read once more for names that aren't known. If the browser throws, the theme's sheet is emptied.

**Architecture Invariant:** a theme's `css` never takes away a state. Its shape of an element, such as a thick border, stays through all of them; its paint doesn't reach a success, a message with a type, a destructive action or a chosen checkbox or switch, nor the line of an invalid field, nor a segment that isn't the chosen one, and its border color and shadow don't reach what shows the focus. `src/runtime/theme-css.ts` splits each rule for that. An element whose focus or type sits inside it says so where the split can read it: a typed message of a toast lacks the part `plain`, a radio option has the state `focused`, and a card drops the line and the shadow of a theme with `!important`. A page without a theme draws as before. What a theme can still do is what its tokens can: hide words in their own color, let the page show through a dialog, give a disabled button the look of any other, and dress a deletion like a harmless one. So a host takes `css` only from people it would let choose its colors. The theme's sheet is the last of every root that holds the kit's elements, and doesn't apply in forced colors.

### Kit → editor

An editor of a host's look, such as the merchant's checkout settings, builds its controls from the token files:

- each global group is a section of the general settings, such as Colors and Controls;
- each component is a section of its own, such as Buttons, with its variants, types, sizes and settings inside;
- every color has a light and a dark value.

The editor stores concrete values and passes them to `configure`.

## Cross-Cutting Concerns

### Theming

Every component works in both themes. By default the kit follows the page's `color-scheme`; the host can choose `light`, `dark` or `system`, which follows the system setting.

### Accessibility

Every component meets WCAG 2.2 at level AA:

- Everything works from the keyboard: Tab moves between components, Enter and Space activate them, the arrow keys move between the options of a radio group and choose them, between tabs, which choose underlined and segmented tabs as they move and leave steps to Enter and Space, with Home and End going to the first and last tab, while Tab moves between the buttons of vertical steps, through the open list of a select, and through the suggestions of a lookup while the focus stays in its input, where Enter chooses one; the up and down arrows change a quantity, and Home and End move it to its limits; the arrow keys, Home, End and typed letters move between the items of a menu; Escape closes what is above the page.
- A calendar is a `grid` with one day in the tab order: the arrow keys move between the days, Home and End to the ends of the week, Page Up and Page Down between the months, and Tab goes on to what the day holds. A chart is a `figure` whose plot is a `slider` over its points, each read with its name and values: the arrow keys go through them, Page Up and Page Down in larger steps, Home and End to the ends, and Escape hides the tip.
- What the user drags moves without dragging too: every card of a board has a button that opens a `menu` of the columns, and the focus goes along with the card. Files are dropped on an area that is also a button.
- Focus is always visible: buttons, links, tabs, checkboxes, switches, radio options, the options of a select, the suggestion a lookup points at, the remove button of a chip, a quantity, a file field, the items of a menu, the headings and rows of a table, the cards of a board and the days of a calendar show an outline from the `focus` tokens on keyboard focus, and text fields and selects draw their border in `focus.color` with a soft ring. The indicator has a contrast of at least 3:1 against the background.
- The focus follows revealed content: a disclosure or a popover opened by its trigger focuses the first control of its content, and gives the focus back to the trigger when it closes with the focus inside; closed content is inert. A disclosure whose trigger stays, with `toggle`, keeps the focus on its trigger. A popover and a menu also close when the focus leaves them, and the focus stays where it went. A menu gives the focus back to its button before the chosen item's `click`, so a dialog the item opens returns it there. A dialog focuses its first field, or the element with `autofocus`, else its content, which the arrow keys then scroll; the page behind is inert. A toast never takes the focus.
- Screen readers get roles and states: `aria-invalid`, `aria-describedby` for hints and errors, `alert` and `status` for status messages, `heading` for headings, `separator` for a divider without a label, `spinbutton` for a quantity, which the host names with `aria-label` or `aria-labelledby`, with `aria-busy` while it waits, `tablist` for tabs, named by their `aria-label`, with a `tab` and a `tabpanel` for each one, named by its label, and a `heading` for each vertical step, holding a button with `aria-expanded` that controls the step's content; a done step's name ends with the group's `done-label`, `dialog` for the panel of a popover, named by the popover's `aria-label`, with `aria-expanded` on its trigger, as on the trigger of a disclosure with `toggle`; `dialog` for a dialog, named by its heading or its `aria-label`; `menu` for a menu, named by its button or its `aria-label`. A field without a `label` is named by its own `aria-label`. A table keeps its roles when it is narrow and each record is a card; a heading that sorts is a button in a column with `aria-sort`, and the first cell of a row that opens is its button. A column of a board is a `list` under a `heading`. A line and a bar chart also hold their values as a table, a donut has them in its legend, and a bar list is a list. Skeletons are hidden from them, and the host marks the region they fill with `aria-busy`.
- Screen readers announce a status message when it is added after the page loads and when its text or type changes. A message that is on the page while it loads is read with the rest of the page. A message of a toast goes after 5 seconds, or 10 with an action, but not while the pointer or the focus is on it; a `danger` stays until it is closed.
- Nothing is told by color alone: a legend names the series of a chart and its tip and table say every value, the earlier period is dashed, and the change of a stat has an arrow, and its sign for screen readers.
- Text has a contrast of at least 4.5:1, interface parts at least 3:1. An inactive control is exempt, as WCAG 2.2 allows: a disabled button, and a successful one, which ignores clicks while the page moves on; a disabled or busy quantity, and the step of a quantity at its limit. For the kit's defaults, axe checks every story in both themes and the token tests check the interface parts; an editor that takes a merchant's values checks their contrast. A decorative part has no contrast to keep: the frame of an outline radio option, whose circle marks the control and its state; the frame of a button option, whose label marks the option while its accent border and ring mark the choice; and the border of a quantity, whose − and + and count mark it. The ring of a segmented radio marker, in `field.color.border`, marks the choice at 3:1.
- Every target is at least 24×24px.
- In forced colors mode, components use the system colors. A highlighted item, such as the option or the menu item under the focus or the chosen segmented tab, draws its text, icons and focus ring in `HighlightText` on `Highlight`, with `forced-color-adjust: none`, so the browser's backplate doesn't cover them; content that a component hides while a label rests on it hides by opacity, which forced colors leave alone. The first series of a chart is `CanvasText`; the others keep their colors, as the system has too few.

### Size

A component reads the height and text of its size step ([TOKENS.md → Size](TOKENS.md#size)) and derives every other measure from them by these rules, so each size reads the same way. `text` and `height` are the component's step:

| Measure | Rule | Medium |
|---|---|---|
| line of a resting floating label | `text` × 4⁄3, rounded up to an even number | 20 |
| side padding of a button, badge and chip | `height` ÷ 2 − 4 | 20 for a button |
| side padding of a field | `field.padding` of the size, `text` by default | 14 |
| padding at the outer side of a field's start or end content, and before the chevron of a select | `text` − 2 | 12 |
| padding of a field's text next to its start or end content | `text` − 4 | 10 |
| icon in a button, field, status message and quantity; the narrowest count of a quantity | `text` + 4 | 18 |
| gap between an icon and the text of a button, field or menu item; between the cards of a board | `text` − 6 | 8 |
| label above a field, hint, error, plain status message, plain link, heading of a table | max(12, `text` − 1) | 13 |
| raised floating label | clamp(11, `text` − 2, 13) | 12 |
| rise of the raised label above the middle of the field | 0.6 × `text` + 1.6, at most what keeps the label 2 inside the field | 10 |
| padding above a status message, an outline radio option, an option of a select and the action of a lookup; the gap between the start, the label and the check of a select option, and inside an outline radio option; the sides of a card of a board and the gap between its columns | `text` − 2 | 12 |
| padding above a quiet status message | `text` | 14 |
| side padding of a status message, an outline radio option, an option of a select, the action of a lookup and a skeleton card; padding of a card | `text` + 2 | 16 |
| option of a menu list: least height; padding above; sides | `height` − 4; (`text` − 3) / 2; `text` − 4 | 44; 5.5; 10 |
| item of a menu: least height; padding above; sides | max(24, `height` − 2); (`text` − 3) / 2; `text` − 4 | 46; 5.5; 10 |
| padding of a menu list and a menu | `text` − 8 | 6 |
| checkbox box | `text` + 2 | 16 |
| switch track: height; width | `text` + 7; twice the height − 6 | 21; 36 |
| switch thumb | the track − 4 | 17 |
| area of a file field: least height; picture of a file | `height` + `text`; `height` − 4 | 62; 44 |
| remove button of a file: width; height | `text` + 18; max(24, `height` − 4) | 32; 44 |
| small icon: in a chip, a menu item, the menu button of a board's card, the check of a select option, the spinner of a button; a plain link and a plain status message from their own, smaller text | `text` + 2 | 16 |
| icon in a badge and at the start of a select option | `text` + 1 | 15 |
| gap between an icon and the text of a chip, a badge, a plain link and a plain status message, each from its own text | `text` − 7 | 6 for a chip |
| gap between a radio circle and its label, and between an icon and the label of a button option | `text` − 8 | 6 |
| radio circle | `text` + `radio.circle.growth`, 6 by default | 20 |
| dot in a chosen radio circle | the circle × 0.4, rounded to a whole pixel | 8 |
| radio option drawn as a button | max(24, `height` − 12) | 36 |
| skeleton bar | `text` − 4 | 10 |
| initials in a thumbnail | `height` × 0.36 | 17 |
| circle of a step in a row | `text` + 10 | 24 |
| number in the circle of a step | max(11, `text` − 2) | 12 |
| gap around the line between steps in a row | `text` − 4 | 10 |
| gap between the circle of a step and its label; the room the line between vertical steps leaves at each circle | `text` − 6 | 8 |
| circle of a vertical step, and the space between vertical steps | `text` × 2 | 28 |
| label of a vertical step | `text` + 6 | 20 |
| gap between the heading of a vertical step and its end content | `text` − 2 | 12 |
| space above the summary of a vertical step | `text` − 10 | 4 |
| indent of the content of a vertical step | `text` × 3 + 2 | 44 |
| gap between the line of a divider and its label | `text` | 14 |
| icon in a thumbnail | `height` ÷ 2 − 4 | 20 |
| overhang of the badge of a thumbnail | `height` ÷ 8 | 6 |

Stats, an empty state, a toast, a calendar and a chart take no size: they follow `font.size` and `font.footnote.size` by rules of the same kind, and a dialog's measures follow `dialog.padding`.

A floating label needs about 40px, so an `xsmall` field puts its label above. A badge's side padding leaves room for a digit inside its height, so a filled one-digit count is a circle at every size.

Any other small measure inside a component follows its text the same way: `text` plus or minus a constant that keeps the medium value, written in the component's CSS.

### Motion

Every transition takes its duration and easing from the `motion` tokens. A continuous turn or sweep, such as the spinner of a loading button or the shimmer of a skeleton, runs at linear speed for `motion.duration.loop`, or a part of it, such as the two thirds the spinner turns in. With reduced motion in the system settings, the kit sets every duration to zero, whatever the configuration says.

### Versioning

Versions follow SemVer.

| Release | What it contains |
|---|---|
| patch | fixes |
| minor | new components and additions to the public surface below; each new attribute, token and setting has a default |
| major | renames and removals |

Within a major version, the public surface keeps its names and meaning, and a minor version only adds to it:

- the tags, and each element's attributes with their values, properties, methods and events;
- each element's slots, CSS parts and custom states;
- the tokens, and the settings with their values;
- the shape of the configuration: the keys `configure` takes and `getConfig` returns;
- the package's entries, `@swell/swell-ui`, each module, each element's `elements/<name>`, `react` and the framework type entries, and the names and props of the React wrappers;
- the entry's functions and the `SwellUI` global: `configure`, `setTheme`, `getConfig`, `onChange`, `version`, `load` and `ready`;
- the members of the runtime a page shares between copies of the kit.

A host names its variants beside the kit's own colors, in `color`, so a minor version adds no plain color there: it would take the name from a host's variant.

The markup a component renders belongs to the component, including the classes and ids in the light DOM of a field component, and changes with any release.

### Delivery

The kit ships as the package `@swell/swell-ui`: ES modules with their TypeScript declarations, the React wrappers, the type entries of the other frameworks, the editor data, `custom-elements.json`, the token files with `resolver.json`, and README.md, TOKENS.md and CHANGELOG.md. `npm run release` runs the full check and packs it, and a release on GitHub publishes it to npm ([CONTRIBUTING.md → Releases](CONTRIBUTING.md#releases)). The JavaScript in `dist/`:

- `index.js`, the entry: the loader and the `SwellUI` global, which import the runtime from its chunk;
- `<module>.js`, each other module's entry;
- `elements/<name>.js`, each element's eager entry, which re-exports its chunk;
- `react/index.js`, the `react` entry, which re-exports each element's wrapper, `react/<name>.js`, made by the factory `react/create.js`;
- `chunks/<name>-<hash>.js`, the runtime, every element's chunk and the code they share, such as `chunks/text-8qtn_62m.js`.

The platform serves the entry `index.js` and the chunks `chunks/*.js` of the current major at `/.swell/ui/v<major>/`. A page takes the entry and the chunks of one build: `index.js` is served with `no-cache` and revalidated on every load, and a chunk, whose name changes with its content, is served as immutable and cached for good. A page left open across a deploy loads a chunk the deploy removed through a fresh `index.js`.
