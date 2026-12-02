// 本机 Remotion 自带的 headless shell 会崩，优先用系统 Chrome。
import { existsSync } from "node:fs";
const SYSTEM = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
export const browserArgs = ["--gl=angle", ...(existsSync(SYSTEM) ? [`--browser-executable=${SYSTEM}`] : [])];
