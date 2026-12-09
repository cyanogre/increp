/**
 * Third-party software and assets shipped in the app. Keep in sync with
 * package.json and THIRD_PARTY_LICENSES.md (versions are read from the
 * installed packages when that file is updated).
 */
export interface LicenseEntry {
  name: string;
  license: string;
  url: string;
  note?: string;
}

export const LICENSES: LicenseEntry[] = [
  { name: 'RepDB', license: 'RepDB Free Tier', url: 'https://repdb.co', note: 'Exercise data by RepDB (repdb.co)' },
  { name: 'Nunito', license: 'SIL Open Font License 1.1', url: 'https://github.com/googlefonts/nunito' },
  { name: '@expo-google-fonts/nunito', license: 'MIT', url: 'https://github.com/expo/google-fonts' },
  { name: 'Expo SDK (expo, expo-*)', license: 'MIT', url: 'https://github.com/expo/expo' },
  { name: 'React, React DOM', license: 'MIT', url: 'https://github.com/facebook/react' },
  { name: 'React Native', license: 'MIT', url: 'https://github.com/facebook/react-native' },
  { name: 'React Native Web', license: 'MIT', url: 'https://github.com/necolas/react-native-web' },
  { name: 'React Native Reanimated, Worklets', license: 'MIT', url: 'https://github.com/software-mansion/react-native-reanimated' },
  { name: 'React Native Gesture Handler', license: 'MIT', url: 'https://github.com/software-mansion/react-native-gesture-handler' },
  { name: 'React Native Screens', license: 'MIT', url: 'https://github.com/software-mansion/react-native-screens' },
  { name: 'React Native SVG', license: 'MIT', url: 'https://github.com/software-mansion/react-native-svg' },
  { name: 'React Native Safe Area Context', license: 'MIT', url: 'https://github.com/AppAndFlow/react-native-safe-area-context' },
  { name: 'Lucide', license: 'ISC', url: 'https://github.com/lucide-icons/lucide' },
  { name: 'i18next, react-i18next', license: 'MIT', url: 'https://github.com/i18next/i18next' },
  { name: 'Zustand', license: 'MIT', url: 'https://github.com/pmndrs/zustand' },
];
