import { createCipheriv, randomBytes, createDecipheriv } from "node:crypto";

function getEncryptionKey(): Buffer {
    const encryptionKey = process.env.PRISM_ENCRYPTION_KEY;

    if (!encryptionKey) {
        throw new Error("Encryption key is missing");
    }

    const key = Buffer.from(encryptionKey, "base64");

    if (key.length !== 32) {
        throw new Error("Encryption key must be 32 bytes");
    }

    return key;
}

export function encryptApiKey(apiKey: string): string {
    const key = getEncryptionKey();
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", key, iv);
    const encryptedChunk = cipher.update(apiKey, "utf8");
    const finalChunk = cipher.final();
    const authentication_tag = cipher.getAuthTag();
    const encrypted = Buffer.concat([encryptedChunk, finalChunk]);

    const ivBase64 = iv.toString('base64');
    const authTagBase64 = authentication_tag.toString('base64');
    const ciphertextBase64 = encrypted.toString('base64');

    const encryptContent = [ivBase64, authTagBase64, ciphertextBase64];
    const serialized = encryptContent.join(':');
    return serialized;
}

export function decryptApiKey(serialized: string): string {
    const parts = serialized.split(":");

    if (parts.length !== 3 || parts.some(part => !part)) {
        throw new Error("Invalid serialized encryption data");
    }

    const [ivBase64, authTagBase64, ciphertextBase64] = parts;
    if(!ivBase64 || !authTagBase64 || !ciphertextBase64){
        throw new Error("Missing serialization data");
    }
    const key = getEncryptionKey();
    
    const iv = Buffer.from(ivBase64, 'base64');
    const authTag = Buffer.from(authTagBase64, 'base64');
    const cipherText = Buffer.from(ciphertextBase64, 'base64');
    if (iv.length !== 12) {
        throw new Error("Invalid IV length");
    }

    if (authTag.length !== 16) {
        throw new Error("Invalid authentication tag length");
    }

    const decipher = createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(authTag);
    const decrypt = decipher.update(cipherText);
    const finalChunk = decipher.final();
    
    const decryptedBuffer = Buffer.concat([decrypt, finalChunk]);
    const decrypted = decryptedBuffer.toString('utf8');
    return decrypted;
}