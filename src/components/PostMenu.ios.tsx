import { Button, Divider, Host, Menu } from '@expo/ui/swift-ui';
import { labelStyle, tint as tintColor } from '@expo/ui/swift-ui/modifiers';
import { REPORT_REASONS, sendReport } from '../reportFlow';
import { PostMenuProps } from './PostMenu.types';

/** Apple's native pull-down menu behind a ••• button. */
export function PostMenu({ username, saved, onView, onTry, onToggleSave, onReport, onBlock, tint }: PostMenuProps) {
  return (
    <Host matchContents>
      <Menu label="More options" systemImage="ellipsis" modifiers={[
          labelStyle('iconOnly'),
          ...(tint ? [tintColor(tint)] : []),
        ]}>
        <Button label="View profile" systemImage="person.crop.circle" onPress={onView} />
        <Button label="Try this look" systemImage="wand.and.stars" onPress={onTry} />
        <Button label={saved ? 'Remove from saved' : 'Save'} systemImage={saved ? 'bookmark.slash' : 'bookmark'} onPress={onToggleSave} />
        {onReport && <Divider />}
        {onReport && (
          <Menu label={`Report @${username}`} systemImage="flag">
            {REPORT_REASONS.map((reason) => (
              <Button key={reason} label={reason} role="destructive" onPress={() => sendReport(username, onReport, reason)} />
            ))}
          </Menu>
        )}
        {onBlock && <Button label={`Block @${username}`} systemImage="hand.raised" role="destructive" onPress={onBlock} />}
      </Menu>
    </Host>
  );
}

