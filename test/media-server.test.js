import test from "node:test";
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { startMediaServer } from "../src/media-server.js";
test("media server serves the requested file", async () => {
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
        }
        finally {
            await server.close();
        }
    }
    finally {
        await rm(tempDir, { recursive: true, force: true });
    }
});
