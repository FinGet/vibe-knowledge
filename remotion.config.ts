import path from "node:path";
import { Config } from "@remotion/cli/config";
import { enableTailwind } from "@remotion/tailwind-v4";

Config.setVideoImageFormat("jpeg");
Config.setOverwriteOutput(true);
Config.overrideWebpackConfig((currentConfiguration) => {
  const withTw = enableTailwind(currentConfiguration);
  return {
    ...withTw,
    resolve: {
      ...withTw.resolve,
      alias: {
        ...(withTw.resolve?.alias ?? {}),
        "@": path.resolve("./src"),
      },
    },
  };
});
// 确保 Headless Chrome 与 Studio 下 WebGL Shader 稳定渲染。
Config.setChromiumOpenGlRenderer("angle");
// 本机自带的 headless shell 会崩，统一用系统 Chrome（scripts/*.mjs 同样处理）。
Config.setBrowserExecutable("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome");
