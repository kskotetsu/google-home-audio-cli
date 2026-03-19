import { stopCastMedia } from "./cast-player.js";
import { resolveTargetDevice } from "./device.js";

export async function runStop(options: { device?: string }): Promise<void> {
  const device = await resolveTargetDevice({ device: options.device, saveSelection: false });
  await stopCastMedia(device.host);
  process.stdout.write(`Playback stopped on ${device.name}\n`);
}
