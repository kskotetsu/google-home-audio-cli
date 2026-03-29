import { mkdtemp, readdir, rm, stat, writeFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import os from "node:os";
import path from "node:path";

import { CliError, EXIT_CODES } from "./types.js";

export type StyleBertVits2Assets = {
  modelDir: string;
  modelPath: string;
  configPath: string;
  styleVectorsPath: string;
};

export type StyleBertVits2SynthesisOptions = {
  sbv2Root?: string;
  pythonPath?: string;
  modelName?: string;
  device?: "cpu" | "cuda";
  language?: "JP" | "EN" | "ZH";
  speakerId?: number;
  style?: string;
  styleWeight?: number;
};

export type GeneratedWav = {
  filePath: string;
  cleanup: () => Promise<void>;
};

export function resolveStyleBertVits2Root(sbv2Root?: string): string {
  const root = sbv2Root ?? process.env.SBV2_ROOT ?? path.resolve(process.cwd(), "..", "Style-Bert-VITS2");
  return path.resolve(root);
}

export function resolveStyleBertVits2Python(pythonPath?: string): string {
  const candidate =
    pythonPath ??
    process.env.SBV2_PYTHON ??
    path.resolve(process.cwd(), "..", "venv_uv", "Scripts", "python.exe");
  return path.resolve(candidate);
}

export async function resolveStyleBertVits2Assets(root: string, modelName = "jvnv-F1-jp"): Promise<StyleBertVits2Assets> {
  const modelDir = path.join(root, "model_assets", modelName);
  const configPath = path.join(modelDir, "config.json");
  const styleVectorsPath = path.join(modelDir, "style_vectors.npy");
  const modelFiles = (await readdir(modelDir).catch(() => [] as string[]))
    .filter((file) => file.endsWith(".safetensors"))
    .sort();
  return {
    modelDir,
    modelPath: modelFiles.length > 0 ? path.join(modelDir, modelFiles[0]) : path.join(modelDir, `${modelName}.safetensors`),
    configPath,
    styleVectorsPath,
  };
}

export async function synthesizeWithStyleBertVits2(
  text: string,
  options: StyleBertVits2SynthesisOptions,
): Promise<GeneratedWav> {
  const root = resolveStyleBertVits2Root(options.sbv2Root);
  const pythonPath = resolveStyleBertVits2Python(options.pythonPath);
  const modelName = options.modelName ?? "jvnv-F1-jp";
  const device = options.device ?? "cuda";
  const language = options.language ?? "JP";
  const speakerId = options.speakerId ?? 0;
  const style = options.style ?? "Neutral";
  const styleWeight = options.styleWeight ?? 1.0;

  const assets = await resolveStyleBertVits2Assets(root, modelName);
  await assertFileExists(pythonPath, "Style-Bert-VITS2 Python executable");
  await assertFileExists(assets.configPath, "Style-Bert-VITS2 config.json");
  await assertFileExists(assets.styleVectorsPath, "Style-Bert-VITS2 style_vectors.npy");
  await assertAnySafetensorsExists(assets.modelDir);

  const tempDir = await mkdtemp(path.join(os.tmpdir(), "ghh-sbv2-"));
  const scriptPath = path.join(tempDir, "synthesize.py");
  const outputPath = path.join(tempDir, "output.wav");
  await writeFile(scriptPath, buildSynthesisScript(), "utf8");

  try {
    await runPython(pythonPath, scriptPath, {
      cwd: root,
      env: {
        PYTHONPATH: root,
      },
      args: [
        "--root",
        root,
        "--model-dir",
        assets.modelDir,
        "--output",
        outputPath,
        "--text",
        text,
        "--device",
        device,
        "--language",
        language,
        "--speaker-id",
        String(speakerId),
        "--style",
        style,
        "--style-weight",
        String(styleWeight),
      ],
    });
  } catch (error) {
    await rm(tempDir, { recursive: true, force: true });
    const message = error instanceof Error ? error.message : String(error);
    throw new CliError(`Style-Bert-VITS2 synthesis failed: ${message}`, EXIT_CODES.SYNTHESIS_FAILED);
  }

  return {
    filePath: outputPath,
    cleanup: async () => {
      await rm(tempDir, { recursive: true, force: true });
    },
  };
}

function buildSynthesisScript(): string {
  return `from __future__ import annotations

import argparse
from pathlib import Path

from scipy.io.wavfile import write

from style_bert_vits2.constants import Languages
from style_bert_vits2.tts_model import TTSModel


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", required=True)
    parser.add_argument("--model-dir", required=True)
    parser.add_argument("--output", required=True)
    parser.add_argument("--text", required=True)
    parser.add_argument("--device", default="cuda")
    parser.add_argument("--language", default="JP")
    parser.add_argument("--speaker-id", type=int, default=0)
    parser.add_argument("--style", default="Neutral")
    parser.add_argument("--style-weight", type=float, default=1.0)
    args = parser.parse_args()

    model_dir = Path(args.model_dir)
    model_paths = sorted(model_dir.glob("*.safetensors"))
    if not model_paths:
        raise FileNotFoundError(f"No .safetensors file found in {model_dir}")

    model = TTSModel(
        model_path=model_paths[0],
        config_path=model_dir / "config.json",
        style_vec_path=model_dir / "style_vectors.npy",
        device=args.device,
    )
    sr, audio = model.infer(
        text=args.text,
        language=Languages[args.language],
        speaker_id=args.speaker_id,
        style=args.style,
        style_weight=args.style_weight,
    )
    write(args.output, sr, audio)


if __name__ == "__main__":
    main()
`;
}

async function runPython(
  pythonPath: string,
  scriptPath: string,
  options: {
    cwd: string;
    env: Record<string, string>;
    args: string[];
  },
): Promise<void> {
  const stderr: string[] = [];

  await new Promise<void>((resolve, reject) => {
    const child = spawn(pythonPath, ["-u", scriptPath, ...options.args], {
      cwd: options.cwd,
      env: { ...process.env, ...options.env },
      windowsHide: true,
      stdio: ["ignore", "ignore", "pipe"],
    });

    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (chunk: string) => {
      stderr.push(chunk);
    });
    child.once("error", (error) => {
      reject(error);
    });
    child.once("exit", (code) => {
      if (code === 0) {
        resolve();
        return;
      }
      reject(new Error(stderr.join("").trim() || `python exited with code ${code}`));
    });
  });
}

async function assertFileExists(filePath: string, label: string): Promise<void> {
  const stats = await stat(filePath).catch(() => null);
  if (!stats?.isFile()) {
    throw new CliError(`${label} was not found: ${filePath}`, EXIT_CODES.INVALID_INPUT);
  }
}

async function assertAnySafetensorsExists(modelDir: string): Promise<void> {
  const files = await readdir(modelDir).catch(() => [] as string[]);
  if (!files.some((file) => file.endsWith(".safetensors"))) {
    throw new CliError(`No .safetensors file was found in: ${modelDir}`, EXIT_CODES.INVALID_INPUT);
  }
}
