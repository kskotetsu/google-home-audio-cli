#!/usr/bin/env node
import { Command } from "commander";

import { getConfigPath, loadConfig, saveConfig } from "./config.js";
import { discoverCastDevices } from "./discovery.js";
import { synthesizeWithStyleBertVits2 } from "./style-bert-vits2.js";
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
  .command("speak")
  .argument("<text>", "Text to synthesize with Style-Bert-VITS2 and cast to the selected Google Hub.")
  .option("--device <name>", "Override the configured cast device name.")
  .option("--host <host>", "Override the media server host/IP.")
  .option("--port <port>", "Override the media server port.", parseInteger)
  .option("--sbv2-root <path>", "Path to the Style-Bert-VITS2 repository root.")
  .option("--python <path>", "Path to the Python executable used by Style-Bert-VITS2.")
  .option("--model-name <name>", "Style-Bert-VITS2 model folder name.", "jvnv-F1-jp")
  .option("--tts-device <device>", "Style-Bert-VITS2 device name.", "cuda")
  .option("--language <language>", "Style-Bert-VITS2 language code.", "JP")
  .option("--speaker-id <id>", "Speaker ID used by the model.", parseInteger, 0)
  .option("--style <name>", "Style name used by the model.", "Neutral")
  .option("--style-weight <weight>", "Style strength used by the model.", parseFloatValue, 1.0)
  .description("Synthesize text with Style-Bert-VITS2, then play the generated wav on a Google Home Hub.")
  .action(
    async (
      text: string,
      options: {
        device?: string;
        host?: string;
        port?: number;
        sbv2Root?: string;
        python?: string;
        modelName?: string;
        ttsDevice?: "cpu" | "cuda";
        language?: "JP" | "EN" | "ZH";
        speakerId?: number;
        style?: string;
        styleWeight?: number;
      },
    ) => {
      const synthesized = await synthesizeWithStyleBertVits2(text, {
        sbv2Root: options.sbv2Root,
        pythonPath: options.python,
        modelName: options.modelName,
        device: options.ttsDevice,
        language: options.language,
        speakerId: options.speakerId,
        style: options.style,
        styleWeight: options.styleWeight,
      });

      try {
        await runPlay(synthesized.filePath, {
          device: options.device,
          host: options.host,
          port: options.port,
        });
      } finally {
        await synthesized.cleanup();
      }
    },
  );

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

function parseFloatValue(value: string): number {
  const parsed = Number.parseFloat(value);
  if (Number.isNaN(parsed)) {
    throw new CliError(`Invalid number: ${value}`, EXIT_CODES.INVALID_INPUT);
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
