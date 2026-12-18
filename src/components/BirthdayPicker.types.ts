export type BirthdayPickerProps = {
  value: Date;
  onChange: (date: Date) => void;
};

/** Oldest and newest birthdays the picker allows. */
export const BIRTHDAY_MIN = new Date(1920, 0, 1);
export const birthdayMax = () => new Date();
