// Learn more https://docs.expo.dev/guides/customizing-metro
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// expo-sqlite on web runs a WebAssembly build of SQLite.
config.resolver.assetExts.push('wasm');
// The exercise catalog ships as a text asset (read once at import time),
// so it is not inlined into the JavaScript bundle.
config.resolver.assetExts.push('catalog');

// SharedArrayBuffer (needed by expo-sqlite on web) requires these headers.
config.server.enhanceMiddleware = (middleware) => {
  return (req, res, next) => {
    res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    middleware(req, res, next);
  };
};

module.exports = config;
