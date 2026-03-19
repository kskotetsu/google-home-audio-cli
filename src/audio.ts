import { access } from "node:fs/promises";
import path from "node:path";
import { constants } from "node:fs";

import { CliError, EXIT_CODES, type SupportedAudioFormat } from "./types.js";

export function detectAudioFormat(filePath: string): SupportedAudioFormat {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".mp3") {
    return "mp3";
  }
  if (ext === ".wav") {
    return "wav";
  }
  throw new CliError(`Unsupported audio format: ${ext || "unknown"}`, EXIT_CODES.INVALID_INPUT);
}

export async function validateInputFile(filePath: string): Promise<void> {
  try {
    await access(filePath, constants.R_OK);
  } catch {
    throw new CliError(`Input file is not readable: ${filePath}`, EXIT_CODES.INVALID_INPUT);
  }
}
