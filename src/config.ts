import { mkdir, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import type { AppConfig } from "./types.js";

export function getConfigPath(): string {
  return path.join(getConfigDir(), "config.json");
}

export async function loadConfig(): Promise<AppConfig> {
  try {
    const raw = await readFile(getConfigPath(), "utf8");
    const parsed = JSON.parse(raw) as AppConfig;
    return sanitizeConfig(parsed);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return {};
    }
    throw error;
  }
}

export async function saveConfig(config: AppConfig): Promise<void> {
  await mkdir(getConfigDir(), { recursive: true });
  await writeFile(getConfigPath(), `${JSON.stringify(sanitizeConfig(config), null, 2)}\n`, "utf8");
}

function sanitizeConfig(config: AppConfig): AppConfig {
  return {
    deviceName: config.deviceName?.trim() || undefined,
    host: config.host?.trim() || undefined,
    port: typeof config.port === "number" ? config.port : undefined,
  };
}

function getConfigDir(): string {
  return path.join(os.homedir(), ".google-home-hub-audio-cli");
}
