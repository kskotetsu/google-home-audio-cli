import os from "node:os";

import { CliError, EXIT_CODES } from "./types.js";

export function resolveServerHost(explicitHost?: string): string {
  if (explicitHost) {
    return explicitHost;
  }

  const networks = os.networkInterfaces();
  for (const entries of Object.values(networks)) {
    for (const entry of entries ?? []) {
      if (entry.family === "IPv4" && !entry.internal) {
        return entry.address;
      }
    }
  }

  throw new CliError("Unable to determine a LAN IPv4 address for the media server.", EXIT_CODES.NETWORK_FAILED);
}
