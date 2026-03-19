import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";

import { CliError, EXIT_CODES, type NormalizedAudio, type SupportedAudioFormat } from "./types.js";

export async function normalizeAudio(inputPath: string, inputFormat: SupportedAudioFormat): Promise<NormalizedAudio> {
  if (inputFormat === "mp3") {
    return {
      filePath: inputPath,
      cleanup: async () => {},
      contentType: "audio/mpeg",
      outputFormat: "mp3",
    };
  }

  return transcodeWavToMp3(inputPath);
}

async function transcodeWavToMp3(inputPath: string): Promise<NormalizedAudio> {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), "ghh-audio-"));
  const outputPath = path.join(tempDir, `${path.basename(inputPath, path.extname(inputPath))}.mp3`);

  await runFfmpeg(inputPath, outputPath);

  return {
    filePath: outputPath,
    cleanup: async () => {
      await rm(tempDir, { recursive: true, force: true });
    },
    contentType: "audio/mpeg",
    outputFormat: "mp3",
  };
}

async function runFfmpeg(inputPath: string, outputPath: string): Promise<void> {
  try {
    await new Promise<void>((resolve, reject) => {
      const child = spawn("ffmpeg", ["-y", "-i", inputPath, "-codec:a", "libmp3lame", "-q:a", "2", outputPath], {
        stdio: "ignore",
      });
      child.once("error", (error) => {
        reject(error);
      });
      child.once("exit", (code) => {
        if (code === 0) {
          resolve();
          return;
        }
        reject(new Error(`ffmpeg exited with code ${code}`));
      });
    });
  } catch (error) {
    const message =
      (error as NodeJS.ErrnoException).code === "ENOENT"
        ? "ffmpeg is required to play wav files, but it was not found in PATH."
        : `ffmpeg failed to convert the audio file: ${(error as Error).message}`;
    throw new CliError(message, EXIT_CODES.TRANSCODE_FAILED);
  }
}
