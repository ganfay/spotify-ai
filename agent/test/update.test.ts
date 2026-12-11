import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { test } from "node:test";
import { newer, sha256, verifyManifest } from "../src/core/update";

test("update: version order", () => {
  assert.equal(newer("v0.3.0", "0.2.1"), true);
  assert.equal(newer("0.2.10", "0.2.9"), true);
  assert.equal(newer("1.0.0", "0.99.99"), true);
  assert.equal(newer("v0.2.1", "0.2.1"), false);
  assert.equal(newer("0.2.0", "0.2.1"), false);
  assert.equal(newer("", "0.0.1"), false);
});

test("update: sha256 in hex", async () => {
  assert.equal(await sha256(new TextEncoder().encode("abc")), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
});

test("update: only a manifest signed with the owner's key passes", async () => {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const pub = publicKey.export({ type: "spki", format: "der" }).subarray(-32).toString("base64");
  const h = "a".repeat(64);
  const text = JSON.stringify({ version: "0.3.0", core: h, app: h, css: h, install: h });
  const sig = sign(null, Buffer.from(text), privateKey).toString("base64");
  assert.equal((await verifyManifest(text, sig, pub))?.version, "0.3.0");
  // Changed by one character: refused.
  assert.equal(await verifyManifest(text.replace("0.3.0", "0.3.1"), sig, pub), null);
  // Signed by someone else: refused.
  const other = generateKeyPairSync("ed25519").privateKey;
  assert.equal(await verifyManifest(text, sign(null, Buffer.from(text), other).toString("base64"), pub), null);
  // Signed, but not the shape the updater needs: refused.
  const bad = JSON.stringify({ version: "0.3.0", core: "x" });
  assert.equal(await verifyManifest(bad, sign(null, Buffer.from(bad), privateKey).toString("base64"), pub), null);
  // Garbage signature: refused, no throw.
  assert.equal(await verifyManifest(text, "not base64!", pub), null);
});
