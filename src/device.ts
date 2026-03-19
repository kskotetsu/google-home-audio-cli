import { loadConfig, saveConfig } from "./config.js";
import { discoverCastDevices, findDeviceByName } from "./discovery.js";
import { promptForDevice } from "./prompt.js";
import type { CastDevice } from "./types.js";

export async function resolveTargetDevice(options: { device?: string; saveSelection?: boolean }): Promise<CastDevice> {
  const config = await loadConfig();
  const devices = await discoverCastDevices();
  const device = await resolveFromSources(devices, options.device, config.deviceName);

  if (options.saveSelection !== false && (!config.deviceName || (!options.device && config.deviceName !== device.name))) {
    await saveConfig({
      ...config,
      deviceName: device.name,
    });
  }

  return device;
}

async function resolveFromSources(
  devices: CastDevice[],
  explicitDeviceName?: string,
  configuredDeviceName?: string,
): Promise<CastDevice> {
  if (explicitDeviceName) {
    return findDeviceByName(devices, explicitDeviceName);
  }
  if (configuredDeviceName) {
    return findDeviceByName(devices, configuredDeviceName);
  }
  return promptForDevice(devices);
}
