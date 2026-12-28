import test from "node:test";
import assert from "node:assert/strict";
import { encryptApiKey, decryptApiKey } from "./encryption.js";
import { randomBytes } from "node:crypto";

const testKey = "sk-test-7f3a9b2c8d4e6f1a5b0c9d3e7a2f8b6c";

test("encrypts randomly and decrypts correctly", () => {
    const encryption1 = encryptApiKey(testKey);
    const encryption2 = encryptApiKey(testKey);
    assert.notEqual(encryption1, encryption2);
    assert.equal(decryptApiKey(encryption1), testKey);
    assert.equal(decryptApiKey(encryption2), testKey);
});

test('tamper detection test', ()=>{
    const encryption = encryptApiKey(testKey);
    let [iv, authTag, cipherText] = encryption.split(":");
    if(!iv || !authTag || !cipherText){
        throw new Error("Missing serialization data");
    }
    cipherText = cipherText.slice(0, 0) + (cipherText[0] === 'A' ? 'B' : 'A') + cipherText.slice(1);
    const encryptContent = [iv, authTag, cipherText];
    const serialized = encryptContent.join(':');
    assert.throws(()=>{
        decryptApiKey(serialized);
    })
})



test("rejects decryption with an incorrect master key", () => {
    const originalEncryptionKey = process.env.PRISM_ENCRYPTION_KEY;

    assert.ok(originalEncryptionKey, "Encryption key must exist");

    try {
        const encrypted = encryptApiKey(testKey);

        const wrongKey = randomBytes(32).toString("base64");
        process.env.PRISM_ENCRYPTION_KEY = wrongKey;

        assert.throws(() => {
            decryptApiKey(encrypted);
        });
    } finally {
        process.env.PRISM_ENCRYPTION_KEY = originalEncryptionKey;
    }
});


test("rejects malformed serialized encryption data", () => {
    assert.throws(() => {
        decryptApiKey("invalid");
    });

    assert.throws(() => {
        decryptApiKey("a:b:c:d");
    });

    // Invalid IV length
    assert.throws(() => {
        decryptApiKey(
            `${Buffer.from("short").toString("base64")}:${randomBytes(16).toString("base64")}:${randomBytes(16).toString("base64")}`
        );
    });

    // Invalid authentication tag length
    assert.throws(() => {
        decryptApiKey(
            `${randomBytes(12).toString("base64")}:${Buffer.from("short").toString("base64")}:${randomBytes(16).toString("base64")}`
        );
    });
});

test("rejects missing or invalid master encryption key", () => {
    const originalKey = process.env.PRISM_ENCRYPTION_KEY;

    try {
        delete process.env.PRISM_ENCRYPTION_KEY;

        assert.throws(() => {
            encryptApiKey(testKey);
        }, /Encryption key is missing/);

        process.env.PRISM_ENCRYPTION_KEY = "invalid-base64-key";

        assert.throws(() => {
            encryptApiKey(testKey);
        }, /Encryption key must be 32 bytes/);
    } finally {
        if (originalKey !== undefined) {
            process.env.PRISM_ENCRYPTION_KEY = originalKey;
        } else {
            delete process.env.PRISM_ENCRYPTION_KEY;
        }
    }
});