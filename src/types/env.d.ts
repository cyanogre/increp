/// <reference types="expo/types" />

// Committed equivalent of the generated expo-env.d.ts so `tsc --noEmit` works
// in CI without starting the Expo CLI first.

declare module '*.catalog' {
  const asset: number;
  export default asset;
}
