export type Undertone = 'cool' | 'warm' | 'neutral';

export const UNDERTONE_QUESTIONS: { question: string; options: { label: string; value: Undertone }[] }[] = [
  {
    question: 'Look at the veins on your inner wrist. What color are they?',
    options: [
      { label: 'Blue or purple', value: 'cool' },
      { label: 'Green or olive', value: 'warm' },
      { label: 'A mix / hard to tell', value: 'neutral' },
    ],
  },
  {
    question: 'Which jewelry looks better on you?',
    options: [
      { label: 'Silver', value: 'cool' },
      { label: 'Gold', value: 'warm' },
      { label: 'Both look good', value: 'neutral' },
    ],
  },
  {
    question: 'How does your skin react to the sun?',
    options: [
      { label: 'Burns easily', value: 'cool' },
      { label: 'Tans easily', value: 'warm' },
      { label: 'Burns a bit, then tans', value: 'neutral' },
    ],
  },
  {
    question: 'Hold white paper next to your face. Your skin looks…',
    options: [
      { label: 'Pink or rosy', value: 'cool' },
      { label: 'Yellow or golden', value: 'warm' },
      { label: 'Neither stands out', value: 'neutral' },
    ],
  },
];

export const UNDERTONE_RESULTS: Record<Undertone, { title: string; body: string; picks: string[] }> = {
  cool: {
    title: 'Cool undertone',
    body: 'Your skin has pink, red or bluish hints. Look for foundations labeled “C” or “pink”.',
    picks: ['Berry and rose blush', 'Blue-red or mauve lipstick', 'Silver, taupe and plum eyeshadow'],
  },
  warm: {
    title: 'Warm undertone',
    body: 'Your skin has golden, peachy or yellow hints. Look for foundations labeled “W” or “golden”.',
    picks: ['Peach and coral blush', 'Orange-red or brick lipstick', 'Bronze, copper and gold eyeshadow'],
  },
  neutral: {
    title: 'Neutral undertone',
    body: 'You have a balance of warm and cool. Look for foundations labeled “N” — lucky you, most shades work.',
    picks: ['Soft pink or nude blush', 'Classic red or rosy-nude lipstick', 'Champagne, brown and mauve eyeshadow'],
  },
};
