import test from "node:test";
import assert from "node:assert/strict";
import { selectDeviceFromAnswer } from "../src/prompt.js";
import { CliError } from "../src/types.js";
const devices = [
    { name: "Nest Hub", host: "192.168.1.10", model: "Nest Hub" },
    { name: "Bedroom Speaker", host: "192.168.1.11", model: "Google Home" },
];
test("selectDeviceFromAnswer returns the selected device", () => {
    assert.equal(selectDeviceFromAnswer(devices, "2"), devices[1]);
});
test("selectDeviceFromAnswer returns undefined for invalid input", () => {
    assert.equal(selectDeviceFromAnswer(devices, "99"), undefined);
});
test("selectDeviceFromAnswer throws when cancelled", () => {
    assert.throws(() => selectDeviceFromAnswer(devices, ""), (error) => {
        assert.ok(error instanceof CliError);
        return true;
    });
});
