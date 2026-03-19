import test from "node:test";
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import { mkdtemp, readFile, rm } from "node:fs/promises";
test("saveConfig writes sanitized config and loadConfig reads it back", async () => {
    const tempHome = await mkdtemp(path.join(os.tmpdir(), "ghh-config-"));
    const originalHome = process.env.USERPROFILE;
    process.env.USERPROFILE = tempHome;
    try {
        const { getConfigPath, loadConfig, saveConfig } = await import("../src/config.js");
        await saveConfig({ deviceName: "  Hub  ", host: " 192.168.0.2 ", port: 8080 });
        const loaded = await loadConfig();
        assert.deepEqual(loaded, {
            deviceName: "Hub",
            host: "192.168.0.2",
            port: 8080,
        });
        const raw = JSON.parse(await readFile(getConfigPath(), "utf8"));
        assert.equal(raw.deviceName, "Hub");
    }
    finally {
        if (originalHome === undefined) {
            delete process.env.USERPROFILE;
        }
        else {
            process.env.USERPROFILE = originalHome;
        }
        await rm(tempHome, { recursive: true, force: true });
    }
});
