#!/usr/bin/env node
import { Command } from "commander";

import { getConfigPath, loadConfig, saveConfig } from "./config.js";
import { discoverCastDevices } from "./discovery.js";
import { runPlay } from "./play.js";
import { runStop } from "./stop.js";
import { CliError, EXIT_CODES } from "./types.js";

const program = new Command();

program
  .name("ghh-audio")
  .description("Play local audio files on a Google Home Hub over Chromecast.")
  .showHelpAfterError();

program
  .command("devices")
  .description("Discover available cast devices on the local network.")
  .action(async () => {
    const devices = await discoverCastDevices();
    if (devices.length === 0) {
      process.stdout.write("No cast devices were found.\n");
      return;
    }
    devices.forEach((device, index) => {
      process.stdout.write(`${index + 1}. ${device.name} (${device.host}${device.model ? `, ${device.model}` : ""})\n`);
    });
  });

const configCommand = program.command("config").description("Manage CLI configuration.");

configCommand
  .command("show")
  .description("Show the current configuration file contents.")
  .action(async () => {
    const config = await loadConfig();
    process.stdout.write(`${JSON.stringify({ configPath: getConfigPath(), ...config }, null, 2)}\n`);
  });

configCommand
  .command("set-device")
  .argument("<name>", "The cast device name to store as the default target.")
  .description("Store the default Google Home Hub device name.")
  .action(async (name: string) => {
    const config = await loadConfig();
    await saveConfig({ ...config, deviceName: name });
    process.stdout.write(`Saved default device: ${name}\n`);
  });

program
  .command("play")
  .argument("<file>", "Path to an mp3 or wav file.")
  .option("--device <name>", "Override the configured cast device name.")
  .option("--host <host>", "Override the media server host/IP.")
  .option("--port <port>", "Override the media server port.", parseInteger)
  .description("Play a local audio file on a Google Home Hub.")
  .action(async (file: string, options: { device?: string; host?: string; port?: number }) => {
    await runPlay(file, options);
  });

program
  .command("stop")
  .option("--device <name>", "Override the configured cast device name.")
  .description("Stop playback on a Google Home Hub.")
  .action(async (options: { device?: string }) => {
    await runStop(options);
  });

program.parseAsync(process.argv).catch(handleError);

function parseInteger(value: string): number {
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed) || parsed <= 0) {
    throw new CliError(`Invalid port: ${value}`, EXIT_CODES.INVALID_INPUT);
  }
  return parsed;
}

function handleError(error: unknown): never {
  if (error instanceof CliError) {
    process.stderr.write(`${error.message}\n`);
    process.exit(error.code);
  }
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exit(1);
}
