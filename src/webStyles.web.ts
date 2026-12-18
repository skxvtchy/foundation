import { colors } from './theme';

/**
 * expo-router draws the web tab bar as a dark pill fixed to the top of the page, where it covers
 * each screen's header. Move it to the bottom, like the iPhone tab bar, and give it the app's
 * light frosted look. Its class names are hashed, so this targets the tab list's ARIA attributes.
 */
const css = `
[role="tablist"][aria-label="Main"] {
  top: auto !important;
  bottom: calc(14px + env(safe-area-inset-bottom));
  height: 54px;
  padding: 6px;
  border-radius: 999px;
  background-color: rgba(255, 255, 255, 0.86);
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

if (typeof document !== 'undefined' && !document.getElementById('baddies-web-styles')) {
  const style = document.createElement('style');
  style.id = 'baddies-web-styles';
  style.textContent = css;
  document.head.appendChild(style);
}

export {};
