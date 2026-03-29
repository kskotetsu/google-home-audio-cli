export type AppConfig = {
  deviceName?: string;
  host?: string;
  port?: number;
};

export type CastDevice = {
  name: string;
  host: string;
  model?: string;
};

export type PlayRequest = {
  filePath: string;
  deviceName: string;
  host?: string;
  port?: number;
  inputFormat: SupportedAudioFormat;
  outputFormat: "mp3";
};

export type SupportedAudioFormat = "mp3" | "wav";

export type NormalizedAudio = {
  filePath: string;
  cleanup: () => Promise<void>;
  contentType: "audio/mpeg";
  outputFormat: "mp3";
};

export class CliError extends Error {
  constructor(
    message: string,
    public readonly code: number,
  ) {
    super(message);
    this.name = "CliError";
  }
}

export const EXIT_CODES = {
  INVALID_INPUT: 2,
  DEVICE_NOT_FOUND: 3,
  SELECTION_CANCELLED: 4,
  TRANSCODE_FAILED: 5,
  NETWORK_FAILED: 6,
  PLAYBACK_FAILED: 7,
  SYNTHESIS_FAILED: 8,
} as const;
