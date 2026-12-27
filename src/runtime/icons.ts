const svg = (body: string, attributes = "") =>
  `<svg ${attributes} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

/** The icon of a message by its type. */
export const TYPE_ICONS: Record<string, string> = {
  danger: svg(
    '<circle cx="12" cy="12" r="9"/><path d="M12 8v4.5"/><path d="M12 16h.01"/>',
  ),
  success: svg(
    '<circle cx="12" cy="12" r="9"/><path d="m8.1 12.3 2.7 2.7 5.1-5.4"/>',
  ),
  warning: svg(
    '<path d="M12 3.9 21 19.8H3z"/><path d="M12 10.2v4.2"/><path d="M12 17.1h.01"/>',
  ),
};

/** The cross of a close button, for the button's `start` slot. */
export const CLOSE_ICON = svg(
  '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  'slot="start"',
);
