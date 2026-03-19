import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";

import { CliError, EXIT_CODES, type CastDevice } from "./types.js";

export async function promptForDevice(devices: CastDevice[]): Promise<CastDevice> {
  if (devices.length === 0) {
    throw new CliError("No cast devices were discovered on the local network.", EXIT_CODES.DEVICE_NOT_FOUND);
  }

  stdout.write("Discovered cast devices:\n");
  devices.forEach((device, index) => {
    stdout.write(`${index + 1}. ${device.name} (${device.host}${device.model ? `, ${device.model}` : ""})\n`);
  });
  stdout.write("Select a device number or press Enter to cancel.\n");

  const rl = createInterface({ input: stdin, output: stdout });
  try {
    while (true) {
      const answer = (await rl.question("> ")).trim();
      const selected = selectDeviceFromAnswer(devices, answer);
      if (selected) {
        return selected;
      }
      stdout.write(`Enter a number between 1 and ${devices.length}, or press Enter to cancel.\n`);
    }
  } finally {
    rl.close();
  }
}

export function selectDeviceFromAnswer(devices: CastDevice[], answer: string): CastDevice | undefined {
  const trimmed = answer.trim();
  if (trimmed === "") {
    throw new CliError("Device selection cancelled.", EXIT_CODES.SELECTION_CANCELLED);
  }

  const index = Number.parseInt(trimmed, 10);
  if (Number.isNaN(index) || index < 1 || index > devices.length) {
    return undefined;
  }

  return devices[index - 1];
}
