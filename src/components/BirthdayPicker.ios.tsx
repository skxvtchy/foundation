import { DatePicker, Host } from '@expo/ui/swift-ui';
import { datePickerStyle, labelsHidden } from '@expo/ui/swift-ui/modifiers';
import { BIRTHDAY_MIN, BirthdayPickerProps, birthdayMax } from './BirthdayPicker.types';

/** Apple's wheel date picker. */
export function BirthdayPicker({ value, onChange }: BirthdayPickerProps) {
  return (
    <Host matchContents style={{ alignSelf: 'center' }}>
      <DatePicker
        selection={value}
        range={{ start: BIRTHDAY_MIN, end: birthdayMax() }}
        displayedComponents={['date']}
        onDateChange={onChange}
        modifiers={[datePickerStyle('wheel'), labelsHidden()]}
      />
    </Host>
  );
}
