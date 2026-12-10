// Used by Jest only (Vite compiles the web build with esbuild). No browserslist lookup: the RN preset sets its own
// targets, and the lookup walks up past the repo root (which the agent sandbox refuses to read).
module.exports = {presets: ['module:@react-native/babel-preset'], browserslistConfigFile: false};
