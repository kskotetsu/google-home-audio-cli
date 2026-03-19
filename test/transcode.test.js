import test from "node:test";
import assert from "node:assert/strict";
import { normalizeAudio } from "../src/transcode.js";
test("normalizeAudio returns mp3 input unchanged", async () => {
    const normalized = await normalizeAudio("C:/tmp/sample.mp3", "mp3");
    assert.equal(normalized.filePath, "C:/tmp/sample.mp3");
    assert.equal(normalized.outputFormat, "mp3");
    await normalized.cleanup();
});
