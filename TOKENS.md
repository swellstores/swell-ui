# Tokens

Tokens are the design values of the components. The kit has a default for each token, and a host changes any of them through its configuration.

## Layers

| Layer | What it holds | Groups |
|---|---|---|
| Global | values that several components share | `color`, `font`, `border`, `focus`, `motion`, `field`, `overlay` |
| Elements | one component each | one group per element, for example `heading`, `button`, `status` |
| Layout | the containers a page is built from | one group per layout component, for example `section` |

- `color` is the global palette: `background`, `foreground`, `border`, `muted`, `accent`.
- `focus` holds the focus outline, the same on every interactive component: `color`, `width`, `offset`.
- `motion` holds the durations and the easing of every transition.
- `field` holds what every field component shares: inputs, selects, text areas, checkboxes, radios and switches.
- `overlay` holds what everything above the page shares: menus, dropdowns, modals, tooltips.
- A page is made of sections, a section of blocks, and a block of elements.

A global group and a component always have different names.

## Palettes

Every group keeps its colors in its own `color` part: `color.accent`, `button.color.background`, `status.color.danger`.

- A color that several components use belongs to the global palette. A color that one component uses belongs to that component's palette.
- A component's colors default to the global palette, or to values that only this component has.
- Palettes use the same names where they apply: `background` for the area, `foreground` for text and icons on it, `border`, and `accent` for the component's own color where it has no fill.

`status` keeps a color for each of its types: `status.color.danger`, `status.color.success`, `status.color.warning`. Its `type` attribute picks the color with that name for the icon and the border.

## Attributes

Each attribute of an element answers one question:

| Attribute | Question | Values | In the configuration |
|---|---|---|---|
| `variant` | which values: colors and any other tokens | `primary`, `secondary`, the host's own | the values of each variant |
| `appearance` | how the component is drawn | `filled`, `outline`, `plain`; fields: `outline`, `filled`, `underline` | the default, as a setting |
| `size` | how large it is | `small`, `medium`, `large` | the size tokens, and the default as a setting |
| `type` | what it means | `status`: `danger`, `success`, `warning` | — |

An element without an attribute takes the default from the configuration.

### Variants

Every component has two variants:

- `primary` is the component without a `variant` attribute. Its values are the component's tokens.
- `secondary` lists only what differs from `primary`. The kit sets it for `button` and `section`; for other components it equals `primary` until a host changes it.

A host adds its own variants in its configuration. A variant changes only the element it is set on. Apps use `primary` and `secondary`.

### Appearance

The component defines each appearance: which roles of its palette it uses for which part. For `button`:

| `appearance` | Background | Border | Text |
|---|---|---|---|
| `filled` | `background` | `border` | `foreground` |
| `outline` | transparent | `border` | `accent` |
| `plain` | transparent | — | `accent` |

A host changes how an appearance looks through the palette of a variant: the `accent` of `button` in `primary` colors outline and plain primary buttons.

### Size

`size` picks the component's size tokens, such as `field.small.height` and `button.large.font.size`, from the element's variant. A button of each size follows the field of the same size, so a button next to a field has its height.

### Type

`type` is what an element means. On `status`, it picks the color with the same name in `status.color` for the icon and the border, the icon itself, and the role that screen readers announce: `alert` for `danger`, `status` for `success` and `warning`.

## Themes

The token files hold the values of the light theme. A token whose dark value differs has it in the dark file next to it. A secondary file holds references only, so the secondary variant follows the theme.

## Names

A token's name is its path from the general to the specific, and the last part is the property:

```
<group>[.<part>].<property>
```

- **group**: a global group or a component: `color`, `font`, `button`, `section`;
- **part**: `color`, `border`, `font`, and a size: `small`, `medium`, `large`;
- **property**: `radius`, `height`, `family`, `size`, `weight`, `tracking`, `padding`, `shadow`, and, in a `color` part, the name of the color: `background`, `foreground`, `border`, `danger`.

Examples: `border.radius`, `heading.font.size`, `button.small.height`, `button.color.background`, `status.color.danger`.

In CSS, each token is available as `--swell-` followed by its path, with dots replaced by hyphens: `--swell-button-color-background`.

| Token type | CSS value |
|---|---|
| `color` | `light-dark()` of the light and dark `hex` values, with `alpha` when present |
| `dimension` | a pixel length |
| `fontFamily` | a font family list |
| `fontWeight` | a number |
| `shadow` | a `box-shadow` list |
| `number` with the unit `em` (see [Extensions](#extensions)) | an `em` length; used by `tracking` |
| `duration` | a time in `ms` |
| `cubicBezier` | a `cubic-bezier()` function |

## References

A default written as `{name}` is a reference: the token takes the value of the token `name` until the host passes its own value.

A token references the global token that does the same job:

- a component token references a global token: `button.border.radius` → `border.radius`, `button.color.accent` → `color.accent`, `button.medium.height` → `field.medium.height`;
- a global token references another global token: `field.color.border` → `color.border`, `focus.color` → `color.accent`;
- a layout component references the one around it: `block.color.background` → `section.color.background`.

Concrete defaults belong to:

- global values that no other token expresses: `color.accent`, `font.size`, `field.medium.height`, `overlay.shadow`;
- values that only one component has: `heading.font.size`, `caption.color.foreground`, `status.color.danger`, `section.padding`.

## Contract files

The contract is written in the [W3C Design Tokens format 2025.10](https://www.designtokens.org/tr/2025.10/format/). Each token has a `$type`, a default `$value` and a `$description`.

| File | Contents |
|---|---|
| `tokens/<group>.json` | one global group: primary variant, light theme |
| `tokens/<group>.dark.json` | the dark values of that group |
| `src/components/<module>/<kind>/<name>/tokens.json` | one component: primary variant, light theme |
| `src/components/<module>/<kind>/<name>/tokens.dark.json` | the dark values of that component |
| `src/components/<module>/<kind>/<name>/tokens.secondary.json` | the secondary variant of that component, as references |
| `resolver.json` | at the repository root; combines the global groups, elements and layout, then the `theme` modifier (`light`, `dark`), then the `variant` modifier (`primary`, `secondary`) |

Each file holds exactly one group, named after the file or the component folder. A dark or secondary file changes tokens that exist in the base file. `resolver.json` lists every token file by path.

## Extensions

Swell UI keeps its own data in `$extensions` under the key `is.swell.ui`, built from the reversed domain `swell.is`:

| Key | On | Holds |
|---|---|---|
| `settings` | a group | the group's settings, each with its `description`, its allowed `values` and its `default`; in a secondary file, a new `default` |
| `contrast` | a color token | the name of the color token that must contrast with it, such as the text on a background: `button.color.background` names `button.color.foreground` |
| `unit` | a `number` token | the CSS unit: `em` for `tracking` |

## Settings

Settings hold the choices of a component that are not values:

- `appearance` on `button`, `field` and `status`, and `size` on `button` and `field`: the default of the attribute with the same name;
- `label` on `field`: where the label of an input or select sits, `above` or `floating`.

A variant can change the default of a setting: the secondary variant draws buttons as `outline`.

## Configuration

A host configures the kit from JavaScript:

```js
SwellUI.configure({
  primary: {
    color: {
      light: { accent: "#0a7c4a", background: "#ffffff" },
      dark: { accent: "#5b8cff", background: "#14171d" },
    },
    font: { family: "Inter" },
    field: { appearance: "filled", size: "small" },
    button: { border: { radius: "999px" } },
  },
  secondary: {
    button: { color: { light: { background: "transparent" } } },
  },
  express: {
    button: { color: { light: { background: "#000000", foreground: "#ffffff" } } },
  },
});

SwellUI.setTheme("dark");
```

- **The top-level keys are variants:** `primary`, `secondary` and the host's own, such as `express`. A host variant lists what differs from `primary`, or from `secondary` when it has `extends: "secondary"`.
- **Inside a variant, keys follow the token names:** `button.border.radius` is `button: { border: { radius } }`. Settings sit next to the tokens of their group: `field: { appearance }`.
- **Inside a `color` part, the first key is the theme:** `light` or `dark`. A color that `dark` leaves out takes the kit's dark default.
- **`configure` replaces the whole configuration** on each call.
- **`setTheme` chooses `light`, `dark` or `auto`;** `auto` follows the system setting and is the default. With `auto`, the kit uses dark colors when the configuration gives `dark` colors or no colors at all.
- **`getConfig()` returns the configuration and the theme,** which the host passes to app frames.
- **The host passes both colors of every `contrast` pair,** and the TypeScript type of the configuration requires both.
- **Font families are names.** The host loads the font files.

## Adding a token

**A global token** is added for a value that several components share. It goes into the file of its group, and a new group gets its own file in `tokens/`. Its default is a concrete value or a reference to another global token.

**A component token** goes into the component's `tokens.json`. Its default is a reference to a global token, or a value that only this component has.

**A dark value** goes into the dark file next to the token. **A secondary value** goes into `tokens.secondary.json`, as a reference.

**A setting** is added when hosts need to choose how components are built. It lists its allowed values and its default.

A new token or setting has a default that leaves the look of every host unchanged. A token or setting is marked with `$deprecated` before a major release renames or removes it. ARCHITECTURE.md → Versioning has the release rules.
