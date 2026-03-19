import { Bonjour } from "bonjour-service";

import { CliError, EXIT_CODES, type CastDevice } from "./types.js";

type ServiceEntry = {
  name?: string;
  host?: string;
  referer?: { address?: string };
  txt?: {
    md?: string;
    fn?: string;
  };
};

export async function discoverCastDevices(timeoutMs = 4000): Promise<CastDevice[]> {
  const bonjour = new Bonjour();

  try {
    const devices = await new Promise<CastDevice[]>((resolve) => {
      const byHost = new Map<string, CastDevice>();
      const browser = bonjour.find({ type: "googlecast" }, (service: ServiceEntry) => {
        const host = normalizeHost(service);
        if (!host) {
          return;
        }
        const name = service.txt?.fn || service.name || host;
        byHost.set(host, {
          name,
          host,
          model: service.txt?.md,
        });
      });

      setTimeout(() => {
        browser.stop();
        resolve([...byHost.values()].sort((a, b) => a.name.localeCompare(b.name)));
      }, timeoutMs);
    });

    return devices;
  } finally {
    bonjour.destroy();
  }
}

export function findDeviceByName(devices: CastDevice[], name: string): CastDevice {
  const match = devices.find((device) => device.name === name);
  if (!match) {
    throw new CliError(`Configured device was not found: ${name}`, EXIT_CODES.DEVICE_NOT_FOUND);
  }
  return match;
}

function normalizeHost(service: ServiceEntry): string | undefined {
  return service.referer?.address || service.host?.replace(/\.$/, "");
}
