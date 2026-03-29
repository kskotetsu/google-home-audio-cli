import assert from "node:assert/strict";
import { mkdir as fsMkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { detectAudioFormat } from "../src/audio.js";
import { startMediaServer } from "../src/media-server.js";
import { selectDeviceFromAnswer } from "../src/prompt.js";
import { resolveStyleBertVits2Assets, resolveStyleBertVits2Python, resolveStyleBertVits2Root } from "../src/style-bert-vits2.js";
import { normalizeAudio } from "../src/transcode.js";
import { CliError, type CastDevice } from "../src/types.js";

async function main(): Promise<void> {
  await run("detectAudioFormat supports mp3 and wav", async () => {
    assert.equal(detectAudioFormat("voice.mp3"), "mp3");
    assert.equal(detectAudioFormat("voice.wav"), "wav");
  });

  await run("detectAudioFormat rejects unsupported extensions", async () => {
    assert.throws(() => detectAudioFormat("voice.ogg"), CliError);
  });

  await run("selectDeviceFromAnswer returns the selected device", async () => {
    const devices: CastDevice[] = [
      { name: "Nest Hub", host: "192.168.1.10", model: "Nest Hub" },
      { name: "Bedroom Speaker", host: "192.168.1.11", model: "Google Home" },
    ];
    assert.equal(selectDeviceFromAnswer(devices, "2"), devices[1]);
    assert.equal(selectDeviceFromAnswer(devices, "9"), undefined);
    assert.throws(() => selectDeviceFromAnswer(devices, ""), CliError);
  });

  await run("normalizeAudio returns mp3 input unchanged", async () => {
    const normalized = await normalizeAudio("C:/tmp/sample.mp3", "mp3");
    assert.equal(normalized.filePath, "C:/tmp/sample.mp3");
    assert.equal(normalized.outputFormat, "mp3");
    await normalized.cleanup();
  });

  await run("media server serves the requested file", async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), "ghh-media-"));
    const filePath = path.join(tempDir, "sample.mp3");

    try {
      await writeFile(filePath, "fake-audio");
      const server = await startMediaServer({
        filePath,
        host: "127.0.0.1",
        contentType: "audio/mpeg",
      });
      try {
        const response = await fetch(server.url);
        assert.equal(response.status, 200);
        assert.equal(response.headers.get("content-type"), "audio/mpeg");
        assert.equal(await response.text(), "fake-audio");
      } finally {
        await server.close();
      }
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  await run("saveConfig writes sanitized config and loadConfig reads it back", async () => {
    const tempHome = await mkdtemp(path.join(os.tmpdir(), "ghh-config-"));
    const originalUserProfile = process.env.USERPROFILE;
    const originalHomeDrive = process.env.HOMEDRIVE;
    const originalHomePath = process.env.HOMEPATH;

    process.env.USERPROFILE = tempHome;
    delete process.env.HOMEDRIVE;
    delete process.env.HOMEPATH;

    try {
      const { getConfigPath, loadConfig, saveConfig } = await import("../src/config.js");
      await saveConfig({ deviceName: "  Hub  ", host: " 192.168.0.2 ", port: 8080 });
      const loaded = await loadConfig();
      assert.deepEqual(loaded, {
        deviceName: "Hub",
        host: "192.168.0.2",
        port: 8080,
      });

      const raw = JSON.parse(await readFile(getConfigPath(), "utf8")) as Record<string, unknown>;
      assert.equal(raw.deviceName, "Hub");
    } finally {
      if (originalUserProfile === undefined) {
        delete process.env.USERPROFILE;
      } else {
        process.env.USERPROFILE = originalUserProfile;
      }
      if (originalHomeDrive === undefined) {
        delete process.env.HOMEDRIVE;
      } else {
        process.env.HOMEDRIVE = originalHomeDrive;
      }
      if (originalHomePath === undefined) {
        delete process.env.HOMEPATH;
      } else {
        process.env.HOMEPATH = originalHomePath;
      }
      await rm(tempHome, { recursive: true, force: true });
    }
  });

  await run("resolveStyleBertVits2 helpers find the expected sibling paths", async () => {
    const tempRoot = await mkdtemp(path.join(os.tmpdir(), "ghh-sbv2-"));
    const modelDir = path.join(tempRoot, "model_assets", "jvnv-F1-jp");
    await fsMkdir(modelDir, { recursive: true });
    await writeFile(path.join(modelDir, "config.json"), "{}");
    await writeFile(path.join(modelDir, "style_vectors.npy"), "vectors");
    await writeFile(path.join(modelDir, "jvnv-F1-jp_e160_s14000.safetensors"), "model");

    try {
      assert.equal(resolveStyleBertVits2Root(tempRoot), path.resolve(tempRoot));
      const assets = await resolveStyleBertVits2Assets(tempRoot, "jvnv-F1-jp");
      assert.equal(assets.modelDir, path.resolve(modelDir));
      assert.equal(assets.configPath, path.join(path.resolve(modelDir), "config.json"));
      assert.equal(assets.styleVectorsPath, path.join(path.resolve(modelDir), "style_vectors.npy"));
      assert.equal(assets.modelPath, path.join(path.resolve(modelDir), "jvnv-F1-jp_e160_s14000.safetensors"));
      assert.equal(
        resolveStyleBertVits2Python(path.join(tempRoot, "venv_uv", "Scripts", "python.exe")),
        path.resolve(tempRoot, "venv_uv", "Scripts", "python.exe"),
      );
    } finally {
      await rm(tempRoot, { recursive: true, force: true });
    }
  });
}

async function run(name: string, fn: () => Promise<void>): Promise<void> {
  try {
    await fn();
    process.stdout.write(`PASS ${name}\n`);
  } catch (error) {
    process.stderr.write(`FAIL ${name}\n`);
    throw error;
  }
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.stack ?? error.message : String(error)}\n`);
  process.exit(1);
});
