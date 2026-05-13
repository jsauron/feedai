export const theme = {
  bg: {
    primary: '#0A0A0A',
    secondary: '#141414',
    card: '#1A1A1A',
    elevated: '#222222',
  },
  accent: {
    primary: '#C9A96E',
    secondary: '#E8D5B0',
    muted: '#6B5A3E',
  },
  text: {
    primary: '#F5F5F0',
    secondary: '#A0A0A0',
    muted: '#505050',
  },
  border: '#2A2A2A',
  error: '#E05252',
  success: '#52C4A0',
} as const;

export const radii = {
  card: 12,
  modal: 16,
  pill: 100,
} as const;

export const shadowAccent = {
  shadowColor: '#C9A96E',
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.08,
  shadowRadius: 12,
  elevation: 6,
} as const;
