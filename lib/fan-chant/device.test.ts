import { mintFanDevice, readFanDevice, signFanDevice } from "./device";

const token = mintFanDevice();
const id = readFanDevice(token);
if (!id.startsWith("ph") || id.length < 8) throw new Error("a phone cookie should carry an id");
if (readFanDevice(`${id}.${"ab".repeat(32)}`)) throw new Error("a forged phone cookie should be ignored");
if (readFanDevice("fanphone01")) throw new Error("a raw phone id should not count as a cookie");
if (readFanDevice(signFanDevice(id)) !== id) throw new Error("a signed phone id should round-trip");

console.log("fan-chant device tests: ok");
