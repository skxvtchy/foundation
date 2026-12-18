import { useEffect } from 'react';
import { ColorScheme, Palette } from './theme';

/**
 * expo-router draws the web tab bar as a dark pill fixed to the top of the page, where it covers
 * each screen's header. Move it to the bottom, like the iPhone tab bar, and give it the app's
 * light frosted look. Its class names are hashed, so this targets the tab list's ARIA attributes.
 */
const css = (colors: Palette, scheme: ColorScheme) => `
[role="tablist"][aria-label="Main"] {
  top: auto !important;
  bottom: calc(14px + env(safe-area-inset-bottom));
  height: 54px;
  padding: 6px;
  border-radius: 999px;
  background-color: ${scheme === 'dark' ? 'rgba(34, 26, 30, 0.86)' : 'rgba(255, 255, 255, 0.86)'};
  -webkit-backdrop-filter: blur(20px) saturate(1.6);
  backdrop-filter: blur(20px) saturate(1.6);
  box-shadow: 0 6px 24px rgba(43, 30, 36, 0.12), 0 0 0 0.5px rgba(43, 30, 36, 0.08);
}
[role="tablist"][aria-label="Main"] [role="tab"] {
  padding: 0 11px;
  border-radius: 999px;
}
[role="tablist"][aria-label="Main"] [role="tab"][data-state="active"] {
  background-color: ${colors.roseSoft};
}
[role="tablist"][aria-label="Main"] [role="tab"] span {
  color: ${colors.muted};
  font-weight: 600;
}
[role="tablist"][aria-label="Main"] [role="tab"][data-state="active"] span {
  color: ${colors.rose};
}
`;

/** Keeps the web tab bar styles in step with the current light/dark palette. */
export function useWebStyles(colors: Palette, scheme: ColorScheme) {
  useEffect(() => {
    if (typeof document === 'undefined') return;
    let style = document.getElementById('baddies-web-styles');
    if (!style) {
      style = document.createElement('style');
      style.id = 'baddies-web-styles';
      document.head.appendChild(style);
    }
    style.textContent = css(colors, scheme);
    document.documentElement.style.colorScheme = scheme;
  }, [colors, scheme]);
}
