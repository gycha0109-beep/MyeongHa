const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
const defaultResolveRequest = config.resolver.resolveRequest;
const localUiSmoke = process.env.MYEONGHA_LOCAL_NATIVE_UI_SMOKE === "1";
if (localUiSmoke && process.env.EXPO_PUBLIC_MYEONGHA_API_ORIGIN !== "http://10.0.2.2:4179") throw new Error("Native UI smoke requires its isolated API origin.");

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (localUiSmoke && process.env.MYEONGHA_LOCAL_NARRATIVE_REHEARSAL === 'explicit-local-only' && moduleName.endsWith('/narrative-rehearsal.js')) {
    return { type: 'sourceFile', filePath: require('node:path').resolve(__dirname, '../../scripts/local/narrative-rehearsal-client.ts') };
  }
  if (localUiSmoke && moduleName === "expo-notifications") {
    return { type: "sourceFile", filePath: require("node:path").resolve(__dirname, "../../scripts/local/native-ui-smoke-notifications.cjs") };
  }
  const resolveDefault = (name) =>
    defaultResolveRequest
      ? defaultResolveRequest(context, name, platform)
      : context.resolveRequest(context, name, platform);

  try {
    return resolveDefault(moduleName);
  } catch (error) {
    if (moduleName.startsWith('.') && moduleName.endsWith('.js')) {
      return resolveDefault(moduleName.slice(0, -3));
    }
    throw error;
  }
};

module.exports = config;
