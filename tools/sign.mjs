#!/usr/bin/env node
// sign.mjs - key pair, signature and check for mod packs.
// ECDSA P-256 with SHA-256; the signature is the raw r||s form (64 bytes) in base64, which is what
// the loader checks in the game with WebCrypto.
//
//   node sign.mjs keygen <private.pem> <public.json>   make a key pair (never overwrites a file)
//   node sign.mjs sign   <private.pem> <file>          print the signature of a file
//   node sign.mjs verify <public.json> <file> <sig>    check a signature (exit code 0 = it matches)
//
// The private key decides what the game will accept as an update of the mod. Keep it out of the
// repository and off any shared place.
import { generateKeyPairSync, createPrivateKey, createPublicKey, sign, verify } from "node:crypto";
import { readFileSync, writeFileSync, existsSync } from "node:fs";

function fail(msg) {
  console.error(msg);
  process.exit(2);
}

const [cmd, ...a] = process.argv.slice(2);
if (cmd === "keygen" && a.length === 2) {
  const [priv, pub] = a;
  if (existsSync(priv) || existsSync(pub)) fail("a key file is already there; not overwriting it");
  const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  writeFileSync(priv, privateKey.export({ type: "pkcs8", format: "pem" }), { flag: "wx", mode: 0o600 });
  const jwk = publicKey.export({ format: "jwk" });
  writeFileSync(pub, JSON.stringify({ kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y }) + "\n", { flag: "wx" });
  console.log("private key:", priv);
  console.log("public key :", pub);
} else if (cmd === "sign" && a.length === 2) {
  const [priv, file] = a;
  const sig = sign("sha256", readFileSync(file), { key: createPrivateKey(readFileSync(priv)), dsaEncoding: "ieee-p1363" });
  process.stdout.write(sig.toString("base64") + "\n");
} else if (cmd === "verify" && a.length === 3) {
  const [pub, file, sig] = a;
  const key = createPublicKey({ key: JSON.parse(readFileSync(pub, "utf8")), format: "jwk" });
  const ok = verify("sha256", readFileSync(file), { key, dsaEncoding: "ieee-p1363" }, Buffer.from(sig, "base64"));
  console.log(ok ? "signature matches" : "signature does NOT match");
  process.exit(ok ? 0 : 1);
} else {
  fail("usage: node sign.mjs keygen <private.pem> <public.json> | sign <private.pem> <file> | verify <public.json> <file> <sig>");
}
