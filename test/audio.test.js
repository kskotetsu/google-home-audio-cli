import test from "node:test";
import assert from "node:assert/strict";
import { detectAudioFormat } from "../src/audio.js";
import { CliError } from "../src/types.js";
test("detectAudioFormat supports mp3 and wav", () => {
    assert.equal(detectAudioFormat("voice.mp3"), "mp3");
    assert.equal(detectAudioFormat("voice.wav"), "wav");
});
test("detectAudioFormat rejects unsupported extensions", () => {
    assert.throws(() => detectAudioFormat("voice.ogg"), (error) => {
        assert.ok(error instanceof CliError);
        return true;
    });
});
