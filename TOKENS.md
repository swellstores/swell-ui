# Tokens

Tokens are the design values of the components. The kit has a default for each token and looks finished with none configured; a host overrides the ones it needs through its configuration.

## Layers

| Layer | What it holds | Groups | In the configuration |
|---|---|---|---|
| Global | values that several components share | `color`, `font`, `border`, `focus`, `motion`, `control`, `field`, `overlay`, `chart` | top level |
| Components | one component each | one group per component, for example `button`, `radio` | under `components` |

- `color` is the global palette: `background`, `foreground`, `border`, `accent`, `danger`, `success`, `warning`, `muted`, and the palettes of the variants, such as `secondary`, a quieter one.
- `font` holds the body font that every text starts from, such as `font.family` and `font.size`; two small sizes, `font.caption.size`, such as the text of a medium chip, and `font.footnote.size`, such as the text of a medium badge; three weights, `font.medium.weight`, such as a raised field label, `font.strong.weight`, such as field labels and errors, and `font.bold.weight`, such as the count of a quantity; and the heading font, `font.heading.family`, `font.heading.weight` and `font.heading.tracking`, for titles, headings, subheadings and the labels of vertical steps.
- `border` holds the corner radius, `border.radius`, with a value per size, `border.xsmall.radius` to `border.xlarge.radius`, each `border.radius` by default, and the widths of borders: `border.width` for frames and lines, and `border.strong.width` for the borders that mark a control, such as an outline button or a radio circle.
- `focus` holds the focus outline, the same on every interactive component: `color`, `width`, `offset`.
- `motion` holds the durations and the easings of every transition: `motion.easing`, and `motion.spring` for pops that overshoot, such as a check or a chip; and `motion.duration.loop`, the period of a continuous motion, such as the shimmer of a skeleton, whose spinner turns in two thirds of it.
- `control` holds the control scale: the height and text of each size, which buttons, fields, quantities, checkboxes, switches, radio groups, status messages, plain links, skeletons, thumbnails, cards, tables, menus and boards share; see [Size](#size). It also holds `control.disabled.opacity`, the fade of a disabled control, a disabled option, a busy quantity and the step of a quantity at its limit.
- `field` holds the look of text fields — input, textarea, select and lookup: their appearance, fill, text and border, the colors of their states, their label, the side padding of their text, `field.padding`, which has a value per size as the control scale does, the space under a label above a field, `field.label.gap`, which a radio group's label takes too unless `radio.label.gap` sets its own, the space between a field and its hint or error, `field.gap`, which checkboxes and radio groups take too, the weight of the error under a field, a checkbox or a radio group, `field.error.font.weight`, which a plain status message takes too, and the width of the ring around a focused or invalid outline field, `field.ring.width`, which the current step takes too. Checkboxes and radios take its border, a switch its border and hover border as the fill of its track, a radio group takes its label, and a file field looks as an outline field does, whatever the appearance.
- `overlay` holds the look of surfaces that float above the page, such as the list of a select: their background, border, shadow, corner radius and padding, how far they keep from the field or the trigger that opens them, `overlay.offset`, and how tall they grow before they scroll, `overlay.height`.
- `chart` holds the colors of the charts: the series, `chart.color.1` to `chart.color.6`, the first `color.accent`; `chart.color.muted`, the earlier period, a seventh series and those after it, and the small parts of a donut together; `chart.color.border`, the lines behind bars and lines; and `chart.color.background`, the bars of a bar list. The six stay apart in both themes, for color-blind people too; a host that changes one, or `color.accent`, checks them again.

Global tokens are always defined on the page, so apps style their own markup with them; component tokens are read by their components.

## Palette

A palette names its colors by role:

| Role | What it colors |
|---|---|
| `background` | the area or the fill |
| `foreground` | text and icons on it |
| `border` | borders |
| `accent` | the color where there is no fill: text, links, outlines, icons |
| `ring` | a soft outline around a control, such as the ring of a focused field |
| `shadow` | the color of a shadow |

- Every group names its colors with these roles: `color.accent`, `button.color.background`, `status.danger.color.background`.
- A variant is a palette of `color` with the roles `background`, `foreground`, `border`, `accent` and, optionally, `shadow`: the kit's `secondary` is a quieter one, `color.secondary.background` and `color.secondary.foreground`, with the page's border, `{color.border}`, and the page's muted text where there is no fill, `{color.muted}`. The kit's `destructive` is the danger color for elements that destroy, such as a button that deletes: `color.destructive.background` and `border` are `{color.danger}`, its text on the fill `{color.background}` and its color where there is no fill `{color.danger}`. Every component that takes variants draws its secondary elements from `secondary`, and components without a variant take quiet areas from it: the background of status messages without a type and the fill of filled fields are `{color.secondary.background}`.
- A variant may also hold its colors under the pointer, in `hover`: `color.secondary.hover.background`, `foreground`, `border` and `accent`. Each defaults to its color at rest, so nothing changes under the pointer until a host sets it. `color.secondary.hover.background` is also the quiet fill under the pointer of plain buttons, the options of selects and lookups, the action of a lookup, the steps of a quantity, the items of a menu, and the rows of a table that open.
- `color.muted` colors the muted text of the page: hints, placeholders, floating labels at rest, optional markers, unchosen tabs, divider labels, the icons of a select, and its chevron through `select.chevron.color.accent`; secondary text and links take it through `color.secondary.accent`. It defaults to `{color.secondary.foreground}`, the text on the secondary fill, so a host that gives secondary buttons their own text keeps its muted text in `color.muted`.
- `color.danger` colors errors: invalid fields, error messages and danger status messages. `color.success` colors success messages and fills a successful button, whose text takes `color.background`. `color.warning` colors warning messages.
- The kit computes no color from another: a color follows another one only when its default references it, as `button.color.background` follows `color.accent`, and a concrete color keeps its value. A host that changes a base color also sets the concrete colors drawn from it:
  - `color.background` and `color.foreground`: `color.border`, `color.secondary.background`, `color.secondary.foreground`, `field.color.border`, `field.hover.color.border`, `field.label.color.foreground`, `color.secondary.shadow`, drawn from `color.secondary.background`, and, in the dark theme, `board.color.background`;
  - `color.accent` and `focus.color`: `field.focus.color.ring`, `radio.checked.color.background`, `button.color.shadow`;
  - `color.danger`: `field.invalid.color.ring`, `status.danger.color.background`, `status.danger.color.border`, `badge.danger.color.background`, `calendar.danger.color.background`, `color.destructive.shadow`;
  - `color.success` and `color.warning`: the background and border of their status type and the background of their badge type, `badge.success.color.background` and `badge.warning.color.background`, and `calendar.success.color.background` and `calendar.warning.color.background`; and `color.success` alone: `stats.success.color.foreground`.

## Attributes

Each attribute of an element answers one question:

| Attribute | Question | Values | In the configuration |
|---|---|---|---|
| `variant` | which colors | `primary`, `secondary`, `destructive`, on `button`, `badge`, `link`, `text` and `thumbnail`; `menu-item`: `destructive` | the variant's palette in `color`, and each component's appearance setting for it |
| `appearance` | how the component is drawn | `filled`, `outline`, `plain`; fields: `outline`, `filled`, `underline`; `radio`: `plain`, `outline`, `segmented`, `button`; `link`: `underline`, `plain`; `status` also `quiet`; `badge`: `filled`, `outline`; `skeleton`: `card`; `card`: `outline`, `filled`; `tabs`: `underline`, `segmented`, `steps`; `table`, `stats` and `calendar`: `plain` | the default, as a setting |
| `size` | how large it is | `xsmall`, `small`, `medium`, `large`, `xlarge`; every component but `text`, `divider`, `disclosure`, `popover`, `ui`, `stats`, `empty`, `toast`, `calendar` and the charts; `table`: `small`, `medium`; `dialog`: `small`, `medium`, `large`, its width; the options of a radio group, a select and a lookup, the items of a menu and the tabs of a tab group take the group's | the size tokens |
| `shape` | which corners | `button`: `pill`; `thumbnail`: `circle` | none |
| `type` | what it is | `text`: `title`, `heading`, `subheading`, `strong`, `body`, `caption`, `footnote`, `eyebrow`; `status` and `badge`: `danger`, `success`, `warning` | `text`: fonts; `status` and `badge`: colors |

An element without an attribute uses the values of its group: the `primary` variant, the `medium` size, the group's corner radius, body text. Each group lists the attribute values that have their own tokens (see [Extensions](#extensions)); an unknown value counts as no attribute.

### Variants

- `primary` is the element without a `variant` attribute. Its values are the group's tokens.
- Any other variant is a palette of `color`. An element with `variant="secondary"` draws each of its group's `color` tokens from the role of the same name in `color.secondary`: a filled secondary button's fill is `color.secondary.background`, a secondary link's color `color.secondary.accent`. The part each role colors stays in the component's appearance table. A secondary value the host doesn't pass takes the kit's default for `secondary`, not the host's primary value.
- A component's appearance setting for a variant sits at the variant's name: `button.secondary.appearance`.
- A variant changes colors and the appearance setting, and only on the element it is set on.
- A component may hold its own colors for one of the kit's variants, where it differs from the palette: `button.secondary.color.background`, `foreground`, `border`, `accent` and `shadow`. Each defaults to the palette's color of its role, `{color.secondary.<role>}`, and a host sets it to draw the component's secondary elements apart from the rest of the palette, such as the text of secondary buttons apart from secondary text. Under the pointer the component takes the palette's `hover`. Under the pointer it takes `button.secondary.hover.color.background`, `foreground`, `border` and `accent`, which default to the palette's colors there, `{color.secondary.hover.<role>}`, not to the button's own colors at rest: a host that gives secondary buttons their own colors gives them their own under the pointer too, apart from the options and plain buttons that share the palette's.
- A host adds a variant of its own as a palette of `color`, with the four roles and, optionally, `shadow` and the four roles under the pointer, `hover`: `color: { promo: { background, foreground, border, accent, hover: { background } } }`, and an element takes it with `variant="promo"`; without `shadow`, a filled button of the variant casts none. Its name is a lowercase word other than `primary`, the kit's variants, `secondary` and `destructive`, the names of `color`'s own tokens, such as `muted`, `danger`, `success` and `warning`, the palette roles and `variant`, `size`, `type` and `state`; a variant with another name or without one of the four roles is reported and skipped. A variant that an area's configuration adds applies inside that area; outside it, an element of that variant keeps its own colors and casts no shadow. A host's variant takes each component's own appearance setting.

### Appearance

The component defines each appearance: which roles of its palette it uses for which part.

| `button` | Background | Border | Text |
|---|---|---|---|
| `filled` | `background` | `border` | `foreground` |
| `outline` | transparent | `border` | `accent` |
| `plain` | transparent | — | `accent` |

A pressed button shrinks a little, or, with the `button.press` setting at `sink`, moves down half a pixel. A filled button casts `button.shadow` in `button.color.shadow`, and `button.hover.shadow` under the pointer; a successful one casts `button.shadow` in `color.success`. Under the pointer a button takes its colors there, `button.hover.color.background`, `foreground`, `border` and `accent`, for the same parts as at rest; a button of a variant takes them from its palette's `hover`, else from its colors at rest. A plain button under the pointer also takes `color.secondary.hover.background`, as an option does; with the `button.outline.hover` setting at `fill`, an outline button takes it too.

| Text field and select | Background | Border |
|---|---|---|
| `outline` | `field.outline.color.background`, transparent by default | `field.color.border`, all sides |
| `filled` | `field.color.background` | `field.color.border`, bottom |
| `underline` | transparent | `field.color.border`, bottom |

Under the pointer the border takes `field.hover.color.border`. A focused field draws it in `focus.color`, an invalid one in `color.danger`, and an outline field adds a ring outside it: `field.focus.color.ring` or `field.invalid.color.ring`. A focused invalid field keeps `color.danger` and `field.invalid.color.ring`, and its line doubles in `color.danger`: around an outline field, under a filled or underline one. With the `field.invalid.focus` setting at `focus`, a focused invalid field takes the focus ring or line of a valid one instead and keeps only its border in `color.danger`. A disabled field fades by `field.disabled.opacity`, `control.disabled.opacity` by default, takes `field.disabled.color.background` over its own background, transparent by default, and draws its text in `field.disabled.color.foreground`, `field.color.foreground` by default. A checkbox and the circle of a radio option take the same border and hover; an invalid one draws its focus outline in `color.danger`. A switch fills its track with them: `field.color.border` off, `field.hover.color.border` under the pointer, `color.danger` while invalid and `color.accent` on; its thumb takes `switch.color.foreground` and casts `switch.shadow` in `switch.color.shadow`. The check in a checked box takes `checkbox.color.foreground`, `color.background` by default. The label of a checkbox or a switch takes `checkbox.label.font.weight` and `checkbox.label.color.foreground`, or `switch.label.…`, the base weight and `color.foreground` by default, and sits the text − 6px from the box or track, or `checkbox.gap` or `switch.gap` if more. A file field draws its area with a dashed border, `file.hover.color.border` under the pointer.

| `radio` option | Frame | Circle |
|---|---|---|
| `plain` | none | `field.color.border` around the fill of an outline field, `field.outline.color.background`; chosen: filled with `color.accent`, its dot in `radio.color.foreground` |
| `outline` | `radio.color.background`, `radio.color.border`; chosen: the border in `color.accent` | the same as `plain` |
| `segmented` | none; the group draws a track in `color.secondary.background` and, under the chosen option, a marker in `radio.color.background` with a ring in `radio.segmented.color.ring`, `field.color.border` by default, and `radio.shadow` in `radio.color.shadow`; the marker takes `radio.segmented.border.radius`, `border.radius` by default, and the track `radio.segmented.track.growth` more, 4px by default; the track keeps 4px around the marker, its border in `radio.segmented.color.border`, transparent by default, and the padding inside it; the labels take `radio.segmented.font.weight` and, while not chosen nor under the pointer, `radio.segmented.color.foreground`, `color.muted` by default | none |
| `button` | `radio.color.background`, a `radio.color.border` border, `border.radius`, the options in equal columns; chosen: the border and an inner ring in `color.accent`, the fill `radio.checked.color.background` and a label in `font.bold.weight` | none |

A badge: `filled` takes `background` and `foreground` and has no border, or, with the `badge.filled.border` setting at `solid`, a border in `border`; `outline`, the default, takes `border` and `accent` on a transparent background. A badge with a `type`, `danger`, `success` or `warning`, takes `badge.<type>.color.background`, `foreground` and `border` in their place: by default a soft fill of the type's color, as a status message has, a border in `color.<type>` and the text in `color.foreground`, as the success and warning colors are made for icons and borders and fall short of 4.5:1 as text. An outline one keeps `badge.color.accent` as its text. A variant's palette takes precedence over the type's colors.

A skeleton is a bar that shimmers between `color.border` and `color.secondary.background`; `card`, from its attribute only, draws the empty frame of an option card: `control.height`, a `border.strong.width` border in `color.border`, `radio.border.radius` and the side padding of an outline option, text + 2, with its bars at its ends.

Tabs: `underline`, the default, marks the chosen tab with a line of `tabs.indicator.width` in `color.accent` over a line in `color.border` under the list; its tabs are `tabs.height` high, the control's height by default, padded by `tabs.padding` and spaced by `tabs.gap`, both 0 by default, while their labels stay at least the text + 10px apart, and the chosen tab's line ends `tabs.indicator.inset` inside its sides, 0 by default, or, on the first tab, starts where the list's line does; `segmented` puts the tabs on a track in `color.secondary.background` and the chosen one on a marker in `tabs.color.background`, with a ring in `field.color.border` and `tabs.shadow` in `tabs.color.shadow`, rounded by `tabs.border.radius` and the track 4px more; `steps`, from the attribute only, numbers each tab in a circle with a `field.color.border` ring, draws the chosen one's circle in `color.accent` with the ring `field.focus.color.ring`, fills a done one's circle with `color.accent` and a check, and joins the steps with lines of `tabs.indicator.width` in `color.border` that turn `color.accent` after a done step. With `orientation="vertical"` the steps stand one under another: each takes its circle at its start, its label as a heading in `color.foreground`, and its line down to the next circle. The `count` of a tab takes `color.muted`.

A card: `outline`, the default, takes `card.color.background` and a `card.color.border` border; `filled` takes `color.secondary.background` without a border. Both take `card.border.radius`. Their padding follows the text of the size, text + 2, unless `card.padding.inline`, at the sides, or `card.padding.block`, at the top and bottom, asks for more at every size; both are 0 by default.

A table has a frame in `color.border` with the corners of `table.border.radius`, or none when `plain`. Its cells, and what stands under its rows, are padded by `table.padding.block` and `table.padding.inline`, in a small table by `table.small.padding.block` and `table.small.padding.inline`. The text of the bar over its rows is in line with that of its cells; the picker of its filters and its search are outline fields without a fill, and with a border only while they have the focus; the picker takes `color.secondary.hover.background` under the pointer. Its headings, the counts in the picker and the dash of an empty cell take `color.muted`.

Stats have a frame and lines between them in `color.border`, with the corners of `stats.border.radius`, or only the lines between those side by side when `plain`. A change takes `stats.success.color.foreground` when it is good news, as `color.success` falls short of 4.5:1 as text, `color.danger` when it is bad and `color.muted` when it is neither.

A board: its columns take `board.color.background`, `board.color.border` and `board.border.radius`, its cards `color.background`, `color.border` and `border.radius`, and `field.color.border` under the pointer when they open. A dragged card casts `overlay.shadow` and leaves a dashed frame in `color.border`; the column under it takes a border in `color.accent`.

A calendar has a frame in `color.border` with the corners of `calendar.border.radius`, or none when `plain`. An item of whole days is a bar over `color.background`, filled with `calendar.color.background`, by default the tint of a focused field's ring, or by its type with `calendar.<type>.color.background`: `success`, `warning`, `danger` or `neutral`. The dot of an item takes `color.accent`, `color.<type>`, or `color.muted` when it is neutral.

A thumbnail: primary fills its box with `thumbnail.color.background`, the accent, and draws initials and icons in `thumbnail.color.foreground`; `secondary` takes `color.secondary.background` and `color.secondary.foreground` with a border in `color.secondary.border`, drawn over a photo too. A circle is fully round; any other thumbnail takes `thumbnail.border.radius`.

A chip has one look: `chip.color.background`, `border` and `foreground`, and its remove button in `accent`.

A quantity takes its colors from the palette: `color.border`, `color.background`, `color.foreground`, and `color.secondary.hover.background` under the pointer.

Badges, chips, quantities, skeleton bars and buttons with `shape="pill"` are pills on every host: their corners are fully round, whatever the corner radius of the host's controls.

A link: `underline`, the default, takes the font of the text around it and draws an underline; `plain`, for a link on its own, draws none, takes the text of a field hint at its size and `link.font.weight`, and is at least 24px high.

A status message: `filled` has its background, border and icon; `outline` its border and icon; `plain` its icon and the font of a field error, with the text of a danger message in `status.danger.color.accent`; `quiet`, a note, the background `color.secondary.background`, the text `color.secondary.foreground`, no border and no type's icon. A message without a type takes `status.color.background` and `status.color.border`; a message with a type takes the background and border of its type, translucent tints of its color, and an outline one draws its border in the type's `accent`. An action in the `end` slot centers the message on it. An invalid field draws its border in `color.danger`, and an invalid radio group its circles and frames, or the track of a segmented group.

An element's appearance comes from its `appearance` attribute, else the component's `appearance` setting for its variant, such as `button.secondary.appearance`, else the component's own `appearance` setting. The options of a radio group take the group's appearance. A secondary badge takes `badge.appearance`. These appearances come from the attribute only, and no setting gives them: `segmented` and `button` of a radio group, `plain` of a link, a table, stats and a calendar, `quiet` of a status message, `card` of a skeleton and `steps` of tabs.

The lists of a select and a lookup, the panels of a popover, a menu and a board's card, the list of a calendar's day and the tip of a chart take `overlay.color.background`, `overlay.color.border`, `overlay.border.radius` and `overlay.shadow` in `overlay.color.shadow`; the option under the pointer or the focus takes `color.secondary.hover.background`, the chosen option of a select shows a check in `color.accent`, and the action at the end of a lookup's list takes `color.accent`. The `select.list.appearance` setting lays the options out: `rows`, the default, across the list with a divider in `overlay.color.border` between them; `menu`, as rounded rows inside the list's padding, the text − 8, without dividers, each 4px lower than a control, with sides of the text − 4 and the corners of `border.radius` − 2, and the action of a lookup as such a row too.

An item of a menu under the pointer or the focus takes `color.secondary.hover.background`, its icon `color.muted`, and a destructive item `color.destructive.accent`.

A dialog and the messages of a toast sit on `color.background`, with `overlay.color.border` and `overlay.shadow` in `overlay.color.shadow`. A dialog has the corners of `overlay.border.radius` and `dialog.padding` at its sides, which the padding above and below its parts follows; `dialog.backdrop.color.background` shades the page behind it. A message has the corners of `border.radius` and its type's icon in `color.success`, `color.warning` or `color.danger`.

### Size

A size is one of five steps, `xsmall`, `small`, `medium`, `large` and `xlarge`, and picks the tokens of its step: `control.small.height`, `badge.large.font.size`. A step sets two values, a height and a text size, and every other measure of a component follows from them; its corners take the radius of the step, `border.<size>.radius`, which is `border.radius` unless the host sets it. A component's own radius, such as `button.border.radius`, follows the step until the host sets it, and then holds at every size.

Two scales hold the steps, in px:

| Tokens | xsmall | small | medium | large | xlarge | Components |
|---|---|---|---|---|---|---|
| `control.<size>.height` | 32 | 40 | 48 | 56 | 64 | buttons, text fields, selects, lookups, quantities, segmented radio groups, skeleton cards, thumbnails, underlined and segmented tabs, the items of a menu, the area of a file field |
| `control.<size>.font.size` | 12 | 13 | 14 | 16 | 18 | the ones above, checkboxes, switches, radio options, status messages, plain links, skeleton bars, tables, boards and the padding of cards |
| `field.<size>.padding` | 12 | 13 | 14 | 16 | 18 | the side padding of the text of text fields, selects and lookups; each follows `control.<size>.font.size` |
| `button.<size>.padding` | 0 | 0 | 0 | 0 | 0 | the least side padding of buttons: the sides are half the height less 4px unless this is more |
| `badge.<size>.height` | 16 | 20 | 24 | 28 | 32 | badges |
| `badge.<size>.font.size` | 10 | 11 | 12 | 13 | 14 | badges |
| `badge.<size>.padding` | 0 | 0 | 0 | 0 | 0 | the least side padding of badges: the sides take half the height less 4px, or less where a one-digit count needs the room, unless this is more |
| `tabs.<size>.height` | 32 | 40 | 48 | 56 | 64 | underlined tabs; each follows `control.<size>.height` |
| `chip.<size>.height` | 24 | 28 | 32 | 36 | 40 | chips |
| `chip.<size>.font.size` | 11 | 12 | 13 | 14 | 16 | chips |

The medium step is the group's own token: `control.height`, `chip.font.size`. A button takes the control step of its size through its own tokens: `button.large.height` → `control.large.height`. A field's padding takes it the same way: `field.large.padding` → `control.large.font.size`.

A field of size `xsmall` puts its label above, whatever `field.label.position` says. Every target stays at least 24px: a checkbox, a switch, a radio option, the steps of a quantity, the remove button of a file, the menu button of a board's card, the days and items of a calendar, and the remove button of a chip, which is as high as the chip.

### Type

- On `text`, `type` picks the fonts, and `eyebrow` is uppercase. `text.font.family` sets the family of body text; `title`, `heading` and `subheading` take theirs from `font.heading.family`, which the labels of vertical steps share. `title`, `heading` and `subheading` also give the element the heading role, with level 1, 2 and 3. The `level` attribute sets the level and gives text of any type the heading role.
- On `status`, `type` picks the type's colors — its accent for the icon, its background and border — the icon itself, and the role that screen readers announce: `alert` for `danger`, `status` for `success`, `warning` and a status without a type.

## Themes

The token files hold the values of the light theme. A token whose dark value differs has it in the dark file next to it. A theme switch changes only `color-scheme`.

## Names

A token's name is its path from the general to the specific, and the last part is the property:

```
<group>[.<attribute value> | .<appearance> | .<state>][.<part>].<property>
```

- **group**: a global group or a component: `color`, `control`, `button`;
- **attribute value**: a value of `size` or `type` other than the default, the type of a calendar's item, or a variant in `color`: `small`, `heading`, `success`, `secondary`;
- **appearance**: a value of the group's `appearance` setting whose look has a value of its own: `outline` in `field.outline.color.background`;
- **state**: a state with values of its own: `hover`, `focus`, `invalid` and `disabled` in `field`, `checked` in `radio`, `hover` in `button` and `file`, `success` in `stats`, `disabled` in `control`;
- **part**: `color`, `border`, `font`, `duration` (in `motion`), `label`, `ring` and `error` (in `field`), `indicator` (in `radio` and `tabs`), `circle` and `track` (in `radio`), `chevron` and `list` (in `select`), `backdrop` (in `dialog`);
- **property**: `radius`, `height`, `width`, `offset`, `inset`, `growth`, `family`, `size`, `weight`, `tracking`, `leading`, `padding` (with `inline` and `block` for its sides), `gap`, `position`, `opacity`, `shadow`, `easing`, `spring`; in a `color` part, a role, or in `chart` the number of a series; in a `duration` part, a speed: `fast`, `base`, `slow`, `loop`.

Examples: `border.radius`, `control.small.height`, `color.secondary.background`, `field.outline.color.background`, `field.hover.color.border`, `text.heading.font.size`, `field.label.position`.

In CSS, each token is available as `--swell-` followed by its name, with dots replaced by hyphens: `--swell-color-secondary-background`.

| Token type | CSS value |
|---|---|
| `color` | `light-dark()` of the light and dark `hex` values, with `alpha` when present |
| `dimension` | a pixel length |
| `fontFamily` | a font family list |
| `fontWeight` | a number |
| `number` with the unit `em` (see [Extensions](#extensions)) | an `em` length; used by `tracking` |
| `number` without a unit | a plain number; used by `leading`, the line height as a multiple of the font size, and `opacity` |
| `duration` | a time in `ms` |
| `cubicBezier` | a `cubic-bezier()` function |
| `shadow` | its geometry: `offsetX`, `offsetY`, `blur` and `spread`; its `color` references a color token, and a component draws the shadow in that token, so a variant or an area that changes the color changes the shadow |

## References

A default written as `{name}` is a reference: the token takes the value of the token `name` until the host passes its own value, so a host that changes `color.accent` also changes `button.color.background` and `focus.color`.

- A component token references a global token or a token of its own group: `button.height` → `control.height`, `button.color.background` → `button.color.accent`.
- A component token under an attribute value references a global token, so it keeps its value when the host changes the group's own token: `button.large.height` → `control.large.height`.
- A shadow holds its geometry and references a color token for its color: `button.shadow` → `button.color.shadow`.

The base values, the ones most sites change, are `color.background`, `color.foreground`, `color.accent`, `color.danger`, `font.family`, `font.size`, `border.radius` and `control.height`.

## Contract files

The contract is written in the [W3C Design Tokens format 2025.10](https://www.designtokens.org/tr/2025.10/format/). Each token has a `$type`, a default `$value` and a `$description`.

| File | Contents |
|---|---|
| `tokens/<group>.json` | one global group, light theme |
| `tokens/<group>.dark.json` | the dark values of that group |
| `src/components/<module>/<name>/tokens.json` | one component, light theme |
| `src/components/<module>/<name>/tokens.dark.json` | the dark values of that component |
| `resolver.json` | at the root; combines the global groups and the components, then the `theme` modifier (`light`, `dark`) |

- Each file holds exactly one group, named after the file or the component folder.
- Attribute values, states and the palette's `secondary` are subgroups in the file of their group.
- A dark file changes tokens that exist in the base file.
- `resolver.json` lists every token file by path.

## Extensions

Swell UI keeps its own data in `$extensions` under the key `is.swell.ui`, built from the reversed domain `swell.is`:

| Key | On | Holds |
|---|---|---|
| `attributes` | a group | the values of each attribute that have a subgroup: `{ "size": ["small", "large"] }`; in `color`, the variants: `{ "variant": ["secondary"] }` |
| `variants` | a component | `true` when its elements take the variants of `color` |
| `states` | a group | its states with values of their own, each a subgroup: `["hover", "focus", "invalid"]`, `["disabled"]` in `control` |
| `settings` | a group or a subgroup | its settings, each with its `description`, its allowed `values` and its `default` |
| `unit` | a `number` token | the CSS unit: `em` for `tracking` |

## Settings

Settings hold the choices of a component that no value expresses:

| Setting | Values | Default |
|---|---|---|
| `button.appearance` | `filled`, `outline`, `plain` | `filled` |
| `button.secondary.appearance` | `filled`, `outline`, `plain` | `outline` |
| `button.destructive.appearance` | `filled`, `outline`, `plain` | `filled` |
| `button.outline.hover` | `border`, `fill` | `border` |
| `button.press` | `shrink`, `sink` | `shrink` |
| `status.appearance` | `filled`, `outline`, `plain` | `filled` |
| `badge.appearance` | `filled`, `outline` | `outline` |
| `badge.filled.border` | `none`, `solid` | `none` |
| `card.appearance` | `outline`, `filled` | `outline` |
| `select.list.appearance` | `rows`, `menu` | `rows` |
| `tabs.appearance` | `underline`, `segmented` | `underline` |
| `field.appearance` | `outline`, `filled`, `underline` | `outline` |
| `field.label.position` | `above`, `floating` | `floating` |
| `field.invalid.focus` | `danger`, `focus` | `danger` |
| `radio.appearance` | `plain`, `outline` | `plain` |
| `radio.indicator.position` | `start`, `end` | `start` |
| `radio.segmented.width` | `fill`, `fit` | `fill` |

An element's attribute for a setting is named after the setting's path inside its group, and overrides the setting on that element: `appearance` for `button.appearance`, `indicator-position` on a radio group for `radio.indicator.position`.

## Configuration

A host configures the kit from JavaScript, at any time; the components on the page follow each call:

```js
SwellUI.configure({
  color: {
    background: { light: "#ffffff", dark: "#14171d" },
    foreground: { light: "#0e1117", dark: "#e8eaef" },
    accent: { light: "#0a7c4a", dark: "#3ecf8e" },
  },
  font: { family: "Inter", size: "15px" },
  control: { height: "40px" },
  field: { appearance: "filled", label: { position: "above" } },
  components: {
    button: {
      border: { radius: "12px" },
      secondary: { appearance: "filled" },
    },
    text: { heading: { font: { size: "22px", weight: 700 } } },
  },
  theme: "system",
});

SwellUI.setTheme("dark");
```

- **The keys are the token names.** A global token sits at its name, `control.small.height` at `control: { small: { height } }`, and a component's under `components`, `button.large.height` at `components: { button: { large: { height } } }`. Settings sit at their names: `field: { appearance }`, `components: { button: { secondary: { appearance } } }`; `theme` sits at the top level.
- **A host's variant is a palette in `color`** at its name, as [Variants](#variants) describes.
- **A color is one value for both themes or `{ light, dark }` with both.** Every other token takes one value for both themes: a CSS string, such as `"40px"`, or `"0 4px 8px -4px"` for a shadow: one outer layer of geometry, without a color, since a component draws it in its color token; a shadow of `"0 0"` or a transparent color token casts none; a number for `fontWeight` and `tracking`, a name or a list of names for `fontFamily`.
- **Font families are names.** The host loads the font files.
- **`css` holds what a theme paints beyond the tokens,** as [Theme CSS](#theme-css) describes. It applies to the whole page, so an area reports and skips it.
- **`configure` replaces the page's configuration,** the theme included, on each call; a token the host leaves out takes its default, and `configure()` with no configuration restores the defaults. The configurations of areas stay until `configure(undefined, id)` removes them.
- **Unknown keys and invalid values are reported in the console and skipped,** and so is a configuration that is not an object. The type `Config` of `@swell/swell-ui` lists every key.
- **The theme is `light`, `dark` or `system`,** set with the `theme` key or with `setTheme`, which keeps the rest of the configuration; `system` follows the system setting. Without a theme, the kit follows the `color-scheme` of the page and writes none.
- **An area of the page takes values of its own.** `configure(config, id)` registers the configuration of the area `id`, and `<swell-ui config="id">` applies it to everything inside, the host's own markup included; every value the area leaves out comes from the page. An area's configuration holds tokens and `theme`, which sets the area's `color-scheme`; settings apply to the whole page, so an area reports and skips them. A second call with the same id replaces the area's configuration, and `configure(undefined, id)` removes it. Inside an area, a global token whose default references another one, such as `focus.color` → `color.accent`, follows the area's value unless the page or the area gives it one.

  ```js
  SwellUI.configure({ theme: "light", color: { background: "#e7d7bc", accent: "#17130e" } }, "summary");
  ```

  ```html
  <swell-ui config="summary"><aside class="summary">…</aside></swell-ui>
  ```

- **`getConfig()` returns the applied configuration with the theme in effect:** the keys and values `configure` accepted, and the theme read from the page's `color-scheme` when the host set none. `getConfig(id)` returns the area's own configuration.
- **`onChange(listener)` calls `listener` after every change of the configuration:** each `configure`, the page's or an area's, and each `setTheme`. It returns the function that unsubscribes the listener. A host that passes the configuration on, such as to a frame, sends `getConfig()` from the listener.

### Theme CSS

A theme can go further than the tokens, with a thick border, a hard shadow or a gradient. Its CSS goes into the `css` key and reaches every element of the kit on the page, also those inside the kit's own:

```js
SwellUI.configure({
  css: `
    swell-button:not([variant], [appearance]) { background: linear-gradient(#ffe45e, #ff9f1c); color: #17130e }
    swell-button, swell-card, swell-input::part(frame), swell-select::part(frame) { border: 3px solid light-dark(#17130e, #f4f0e6) }
    swell-button, swell-card { box-shadow: 4px 4px 0 light-dark(#17130e, #f4f0e6) }
    swell-button:hover { box-shadow: 2px 2px 0 light-dark(#17130e, #f4f0e6) }
    swell-tabs::part(chosen) { text-transform: uppercase }
  `,
});
```

- **A selector names an element and maybe one of its parts.** It narrows the element by `variant`, `appearance`, `size`, `type`, `shape`, `placement` and `disabled`, by `:not()` of those, and by `:hover`, `:active`, `:focus`, `:focus-visible`, `:focus-within`, `:disabled` and `:state()`. The state stands on the element, before the part: `swell-checkbox:hover::part(box)`. For a disabled field write `[disabled]`, for an appearance that a setting gives `:state(outline)`. A rule without `appearance` paints them all, so narrow one for badges, buttons and messages with `:not([appearance])`. In a list, only the selectors of the kit's elements stay. `swell-ui` has no look of its own.
- **The parts** are the CSS parts that each element's documentation lists, and `swell-checkbox::part(box)`, `swell-switch::part(track)`, `swell-switch::part(thumb)` and `swell-file::part(frame)`, which only work here. What an element draws inside itself has none: a border on a divider or an outline radio option goes around the whole box, and the row of a board's columns scrolls, so it cuts off their shadow. A fill on `swell-table::part(row)` or `part(cell)` covers the one under the pointer: give it one in `swell-table::part(row):hover`.
- **Only what these lists name applies.** A value is written out, without `calc()`, `inherit` and the like; a variable stands without a value in its place, `var(--name)`. A theme can't set variables, and `url()`, comments inside a value and `!important` are left out.

  | Property | What it takes |
  | --- | --- |
  | `color`, `background-color` | a color |
  | `background-image`, `background` | one gradient, and a color under it; see below |
  | `border` and its sides | a line, a color and a width in `px` or `rem`: up to 4px, 12px for a card, stats, a table, a calendar, a board's column, a dialog, a panel, a list and a message, and 3px for a link, which has one below only. The track and the thumb of a switch have the same one all around, and a switch and a checkbox none that's `double` |
  | `border-radius` | `px` or `rem`: any for what holds one line, such as a button, a badge or the frame of an input, else up to 32px |
  | `box-shadow` | up to four layers, their colors written out or the kit's own, such as `var(--swell-color-accent)`; see below |
  | `text-shadow` | on badges, buttons, chips, links, menu items, a single stat, texts and the parts of tabs: two layers with a blur up to 16px, one of them up to 2px away |
  | `font-family` | up to 16 fonts, none of signs in place of letters |
  | `font-weight`, `font-style`, `font-variant-caps`, `text-transform` | 100 to 1000; `italic`, `oblique`; `small-caps`, `all-small-caps`; `uppercase`, `lowercase`, `capitalize` |
  | `letter-spacing` | -0.5px to 2px or `0.15em`; for a text and a badge to 4px or `0.3em` |
  | `text-decoration` | `none` or `underline`, with its style and color |

- **A gradient runs smoothly over the whole element.** A `linear-gradient` has two or three colors at least 45% apart, such as `#d8b45f, #f0dca0 45%, #b58a32`, and a `radial-gradient` two at least 60% apart, such as `circle at top, #fff, #eee 70%`. Their places are in `%`. Stripes, dots, tiles, hard edges, a second gradient and `conic-gradient` are left out, as they can strike out a price or write another one. A gradient goes on surfaces: badges, boards, buttons, calendars, cards, chips, dialogs, dividers, empty states, menus, popovers, skeletons, stats, messages, tables but not their rows and cells, the parts of tabs, thumbnails and toasts.
- **The color and the type of a disclosure, a tab and tabs are the page's,** as they hold the page's own words with no ground of their own. Tabs take theirs on their parts.
- **A shadow leaves what's around its element to read.** With its spread it reaches 8px to each side, 4px for a badge and a chip, and the blur of one layer goes on to 24px, or 12px. What takes a border of 12px takes a deep, soft one too: `0 20px 40px -10px`, up to 24px down and half its blur. An inset one stays within 4px of the edge. A checkbox, a switch and a link have none.
- **A side without a line,** `none` or `0`, keeps the kit's line without a color: nothing moves, and the line still shows an error or the focus.
- **`var()` in a shorthand** hides its parts from a script, so set one of them in a rule of its own: `swell-card { border: 3px solid var(--swell-color-foreground) } swell-card { border-bottom-width: 6px }`. Instead of `font`, write its parts.
- **`@media` works;** every other rule with an `@` and rules in a rule are left out. For a color per theme write `light-dark()`: `prefers-color-scheme` doesn't follow `setTheme()`.
- **`:hover`, `:active`, the focus and an open list change colors and shadows.** The border's width and style, the corners and the type are left out there: a button that grows moves away from the press, and one with new corners misses it. They stay with a look or a choice, such as `:state(outline)` and `:state(checked)`. `button.press` says how a pressed one looks.
- **States keep the colors of the tokens.** The width, corners and type of a theme go through every state. Its colors and shadows don't reach a success, a message, toast or badge with a type, a destructive action or a chosen checkbox or switch. On an invalid field only the background and the text of the frame are the theme's. The border color and the shadow of a theme don't reach what shows the focus. In segmented radio options and tabs only the chosen one takes a theme's paint, with `swell-radio-option:state(checked)` and `swell-tabs::part(chosen)`; painted all alike, they wouldn't say which it is. A destructive button takes its look from `color.destructive` and `button.shadow`.
- **Forced colors,** the high contrast of the system, are the person's own: a theme's `css` doesn't apply there.
- **The theme answers for its contrast,** as it does with its tokens: text on what it paints needs 4.5:1, a dialog or a menu a ground that hides the page's words, and a chosen tab, a disabled button and the focus a look that sets them apart. What is typed in a field, labels, hints, counts and table headings take their color from the tokens, so a theme that paints behind them sets `field.color.foreground`, `color.foreground` and `color.muted` too.
- **What is left out is reported in the console,** and `getConfig().css` holds what applies. What the browser itself can't read, such as a property it doesn't know or `::part(row):nth-child(even)`, is gone before the kit sees it. A text doesn't apply at all when it has over 65,536 characters, as written or as the browser reads it, with a line for each side of a border; brackets more than 10 deep in each other; or over 2,000 characters in one selector or declaration. A theme's rules win over the classes of the page.
