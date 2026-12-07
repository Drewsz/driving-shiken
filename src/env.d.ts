/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/react" />

/** package.json version, injected at build time. */
declare const __APP_VERSION__: string;
/** "YYYYMMDD-<short sha of all question JSON>", injected at build time. */
declare const __DATA_VERSION__: string;
/** "YYYYMMDD-<commit sha or 'local'>", injected at build time. */
declare const __BUILD_ID__: string;
