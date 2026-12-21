// The app logo as an SVG string, so it can be recoloured to match the theme
// (used for the logo image and for the browser tab icon).
export const DEFAULT_LOGO_COLORS = ["#27374d", "#526d82", "#9db2bf"];

export function logoSvg([c1, c2, c3] = DEFAULT_LOGO_COLORS) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" fill="none"><defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="4" y1="4" x2="60" y2="60"><stop offset="0" stop-color="${c1}"/><stop offset="0.5" stop-color="${c2}"/><stop offset="1" stop-color="${c3}"/></linearGradient></defs><g stroke="url(#g)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="56" height="56" rx="17"/><path d="M22 4v11M42 4v11"/><path d="M16 30l4.5 4.5L28 26"/><path d="M36 30h10"/><circle cx="22" cy="46" r="5"/><path d="M36 46h10"/></g></svg>`;
}

export const logoUrl = (colors) =>
  `data:image/svg+xml,${encodeURIComponent(logoSvg(colors))}`;
