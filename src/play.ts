import path from "node:path";

import { loadConfig } from "./config.js";
import { detectAudioFormat, validateInputFile } from "./audio.js";
import { castMedia } from "./cast-player.js";
import { resolveTargetDevice } from "./device.js";
import { startMediaServer } from "./media-server.js";
import { resolveServerHost } from "./network.js";
import { normalizeAudio } from "./transcode.js";

export async function runPlay(filePath: string, options: { device?: string; host?: string; port?: number }): Promise<void> {
  const absolutePath = path.resolve(filePath);
  await validateInputFile(absolutePath);
  const inputFormat = detectAudioFormat(absolutePath);
  const config = await loadConfig();
  const device = await resolveTargetDevice({ device: options.device });

  const normalized = await normalizeAudio(absolutePath, inputFormat);
  const mediaHost = resolveServerHost(options.host ?? config.host);

  const server = await startMediaServer({
    filePath: normalized.filePath,
    host: mediaHost,
    port: options.port ?? config.port,
    contentType: normalized.contentType,
  });

  try {
    await castMedia({
      host: device.host,
      mediaUrl: server.url,
      contentType: normalized.contentType,
    });
    process.stdout.write(`Playback started on ${device.name}: ${absolutePath}\n`);
    await wait(15000);
  } finally {
    await server.close();
    await normalized.cleanup();
  }
}

async function wait(ms: number): Promise<void> {
  await new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
