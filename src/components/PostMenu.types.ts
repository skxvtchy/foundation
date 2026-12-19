export type PostMenuProps = {
  username: string;
  saved: boolean;
  onView: () => void;
  onTry: () => void;
  onToggleSave: () => void;
  /** Present when you're allowed to report this person. */
  onReport?: (reason: string) => Promise<void>;
  /** Present when you're allowed to block this person. */
  onBlock?: () => void;
  /** Colour of the ••• glyph. */
  tint?: string;
};
