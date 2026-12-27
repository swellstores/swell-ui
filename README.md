# Swell UI

Web components for Swell checkout, dashboard, apps and storefronts, styled by the host through design tokens.

The components are custom elements (`<swell-button>`, `<swell-input>`, `<swell-checkbox>`, …), so they work with any framework or none. They look finished with no configuration, and each host overrides the design tokens it needs, so the same component looks native in every host.

## Table of Contents

- [Background](#background)
- [Install](#install)
- [Usage](#usage)
- [Elements](#elements)
- [Loading](#loading)
- [Frameworks](#frameworks)
- [Apps and storefronts](#apps-and-storefronts)
- [Browser support](#browser-support)
- [API](#api)
- [Contributing](#contributing)
- [License](#license)

## Background

Swell apps add their own UI to the checkout and the dashboard, and that UI has to look like the host around it. The kit gives every host and app the same components, and each host configures their look from JavaScript: the values the components share, such as the palette, the font and the corner radius, and the values of single components, with a light and a dark value for any color. [TOKENS.md](TOKENS.md) describes the tokens.

## Install

```sh
npm install @swell/swell-ui
```

Import the kit once. Its entry holds the configuration and the loader, which loads each element the first time its tag appears on the page ([Loading](#loading)):

```js
import { configure } from "@swell/swell-ui";
```

The modules `board`, `calendar` and `chart` are also entries of their own, which define all of a module's elements at once: `import "@swell/swell-ui/chart";`.

Without a bundler, a page loads the entry the Swell platform serves as a module script ([Apps and storefronts](#apps-and-storefronts)); the entry also sets the `SwellUI` global.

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

## Elements

| For | Element |
|---|---|
| a list of records | `<swell-table>` |
| numbers side by side, each with its change | `<swell-stats>`, with a `<swell-stat>` each; `appearance="plain"` for a quiet strip over a list |
| numbers over time | `<swell-line-chart>`, `<swell-bar-chart>` |
| the parts of a whole | `<swell-donut-chart>` |
| a ranking | `<swell-bar-list>` |
| a board of records, dragged from column to column | `<swell-board>` |
| a calendar of bookings, classes or rentals | `<swell-calendar>` |
| an empty state, also in the `empty` slot of a table | `<swell-empty>` |
| a dialog, for a form, a question or a record's details | `<swell-dialog>` |
| a message about what just happened | `<swell-toast>` |
| a message that stays in the page | `<swell-status>` |
| a menu of actions | `<swell-menu>`, with a `<swell-menu-item>` each |
| any other content under a button | `<swell-popover>` |
| a text, a number, a date, a time or a month | `<swell-input>` |
| a long text | `<swell-textarea>` |
| a text with suggestions | `<swell-lookup>` |
| a file | `<swell-file>` |
| one of several options | `<swell-radio>`, `<swell-select>` |
| yes or no | `<swell-checkbox>`; `<swell-switch>` for a setting that takes effect at once |
| how many of an item | `<swell-quantity>` |
| an action or a link | `<swell-button>`, `<swell-link>` |
| views that take turns, or steps | `<swell-tabs>` |
| content that opens in its place | `<swell-disclosure>` |
| headings and text | `<swell-text>` |
| a frame, a line between parts | `<swell-card>`, `<swell-divider>` |
| a state or a count, a value to remove, a small picture | `<swell-badge>`, `<swell-chip>`, `<swell-thumbnail>` |
| the place of content on its way | `<swell-skeleton>` |

### Records

A table, a chart, a board and a calendar draw an app's records as they are:

```html
<h2 id="title">Repairs</h2>
<swell-table aria-labelledby="title" search="Find a repair" openable></swell-table>

<script type="module">
  const table = document.querySelector("swell-table");
  table.columns = [
    { id: "customer.name", label: "Customer" },
    { id: "due", label: "Due", type: "date" },
    { id: "cost", label: "Cost", format: { style: "currency", currency: "USD" } },
  ];
  table.rows = [
    { id: 1042, customer: { name: "Mara Lind" }, due: "2026-12-28", cost: 48 },
    { id: 1043, customer: { name: "Omar Haddad" }, due: "2027-01-04", cost: 120.5 },
  ];
  table.addEventListener("open", (event) => console.log(event.detail.row));
</script>
```

- Records, columns, series and filters are arrays, so they are properties, not attributes: `rows` of a table or a chart, `items` of a board or a calendar. Set a new array to show a change.
- An attribute, or a column of a table, names the field to show, `customer.name` for one inside another: `<swell-bar-chart category="month" value="sales">`. A property and a column also take a function of the record: `chart.value = (order) => order.total - order.refunded`.
- The `filters` of a table, each a `label` and a `match` function, are a picker before its search. Under its rows it says how many there are, by name with `total-label="{count} repair | {count} repairs"`, the words for one first.
- A cell without a value shows a dash, which the search and the CSV leave out, so don't write one yourself.
- `aria-label`, or `aria-labelledby` with the id of its heading, names the element.
- Pass a day as `2026-12-28`. A full time shows on the reader's clock, or in the `time-zone` of a calendar. So of a day stored as midnight UTC, `2026-12-28T00:00:00Z`, pass a table and a calendar `.slice(0, 10)`; a chart takes it as it is.
- `open`, and a calendar's `add`, fire once for a double click, and not at all when a listener calls `preventDefault()` on the click.
- `item-label` and `item-type` name a field. Every other `…-label` attribute, and `empty`, is a text of the element itself, English by default. Dates and numbers follow the nearest `lang`.
- The element fills the width it gets: in a flex row, give it `flex: 1`. In a `<swell-card>`, a table and a calendar go without a frame of their own: `appearance="plain"`.

### Above the page

A menu opens a form in a dialog, and a toast says it is saved:

```html
<swell-menu>
  <swell-button slot="trigger" type="button" variant="secondary">Actions</swell-button>
  <swell-menu-item id="edit">Edit</swell-menu-item>
  <swell-divider></swell-divider>
  <swell-menu-item variant="destructive">Delete</swell-menu-item>
</swell-menu>

<swell-dialog heading="Edit repair">
  <form id="repair">
    <swell-input label="Due" type="date" name="due" value="2026-12-28" required></swell-input>
  </form>
  <swell-button slot="actions" form="repair">Save</swell-button>
</swell-dialog>

<swell-toast></swell-toast>

<script type="module">
  const dialog = document.querySelector("swell-dialog");
  document.querySelector("#edit").addEventListener("click", () => dialog.show());
  document.querySelector("#repair").addEventListener("submit", (event) => {
    event.preventDefault();
    dialog.close();
    document.querySelector("swell-toast").show("Repair saved", { type: "success" });
  });
</script>
```

## Loading

The entry, `dist/index.js`, holds the loader and the `SwellUI` global, and imports the configuration from a chunk. Each element is a chunk of its own in `dist/chunks/`, with a content hash in its file name, and the code several elements share sits in chunks there too. A page downloads the entry, the configuration and the chunks of the elements it renders.

- The loader watches the document: every kit element on the page when the entry runs, and every one added later, loads its chunk once.
- Until its chunk loads, a kit element is hidden and keeps its place in the layout. `<swell-ui>` shows its content all along: it renders nothing of its own.
- A component that renders kit elements in a shadow root of its own passes that root to `load`, which watches it as it watches the document:

  ```js
  SwellUI.load(this.shadowRoot);
  ```

- `load(tags)` loads elements before they appear, and `ready(tags)` waits until they are defined; `ready()` waits for every kit element on the page now, such as before a script calls a method, `show()`, as the page loads. Both reject when a chunk can't load.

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

  An array or a function is a prop like any other, and what an event tells is in `event.detail`:

  ```jsx
  import { SwellCalendar } from "@swell/swell-ui/react";

  <SwellCalendar
    aria-label="Rentals"
    items={rentals}
    from="start"
    to="end"
    itemLabel={(rental) => rental.customer.name}
    onMonth={(event) => loadRentals(event.detail.first, event.detail.last)}
  />;
  ```

  A prop that goes back to `undefined` takes its default again; `value`, `month`, `sort`, `name`, `type` and `label` stay as they are. Send a form of controlled fields in `onSubmit`, with `event.preventDefault()`: React 19 resets a form after its `action`, which empties them.

- **Preact, Solid, Vue and Svelte**: use the elements by their tags and add the framework's type entry to `compilerOptions.types` in `tsconfig.json`, next to the type packages listed there; it types every element's attributes, properties and events:

  ```json
  { "compilerOptions": { "types": ["@swell/swell-ui/vue"] } }
  ```

  The entries are `@swell/swell-ui/preact`, `/solid`, `/vue` and `/svelte`. Vue renders the elements as custom elements when its compiler option `isCustomElement` returns `true` for tags that start with `swell-`.

  Preact and Vue write a property of an element that isn't defined yet as an attribute, `rows="[object Object]"`. So import an element that takes an array or a function where you render it, `import "@swell/swell-ui/elements/table";`, or, in the kit the platform serves, wait for it before the first render: `await SwellUI.load(["swell-table"]);`. In Solid, such a property is `prop:rows`.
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

- Components: their attributes, properties, events, slots, parts and states, in the package's `custom-elements.json` (Custom Elements Manifest).
- The entry's functions, also on the `SwellUI` global: `configure`, `setTheme`, `getConfig`, `onChange` and `version` in [TOKENS.md → Configuration](TOKENS.md#configuration), `load` and `ready` in [Loading](#loading).
- Tokens and settings: [TOKENS.md](TOKENS.md), the files in [`tokens/`](tokens) and each component's `tokens.json`.

## Contributing

Ask questions in an issue on GitHub. [CONTRIBUTING.md](CONTRIBUTING.md) describes how changes and releases are made.

## License

[MIT](LICENSE) © Swell Commerce Corp.
