import { encryptApiKey,decryptApiKey } from "../utils/encryption.js";
import { saveUserAIConfig, getUserAIConfig, deleteUserAIConfig } from "../repositories/userAIConfigRepository.js";
import { type ProviderType, supportedProviders } from "../types/aiConfig.js";

function validateUserId(userId: string) {
    if (!userId || userId.trim().length === 0) {
        throw new Error("Unauthenticated User");
    }
}

export async function saveUserAIConfigService(userId: string, provider: ProviderType, modelId: string, apiKey?: string){
    validateUserId(userId);

    if (!supportedProviders.includes(provider)) {
        throw new Error("Invalid AI provider");
    }
    if(!modelId || modelId.trim().length === 0){
        throw new Error("Invalid model ID");
    }
    
    const existingConfig = await getUserAIConfig(userId);
    let encryptedKey: string;
    if (apiKey !== undefined) {
        if (apiKey.trim().length === 0) {
            throw new Error("Invalid API key");
        }
        encryptedKey = encryptApiKey(apiKey);
    }else if(existingConfig && existingConfig.provider === provider){
        encryptedKey = existingConfig.encrypted_api_key;
    }else if(!existingConfig){
        throw new Error("API key is required for initial configuration");
    }else{
        throw new Error("A new API key is required when changing providers");
    }
    const savedConfig = await saveUserAIConfig(userId, provider, encryptedKey, modelId);
    return savedConfig;
}

export async function getUserAIConfigMetadataService(userId: string){
    validateUserId(userId);
    const userConfig = await getUserAIConfig(userId);
    if(!userConfig){
        throw new Error("User Configuration Unavailable");
    }
    return {
        provider: userConfig.provider,
        modelId: userConfig.model_id
    }
}

export async function getDecryptedUserAIConfigService(userId: string){
    validateUserId(userId);
    const userConfig = await getUserAIConfig(userId);
    if(!userConfig){
        throw new Error("User Configuration Unavailable");
    }
    const apiKey = decryptApiKey(userConfig.encrypted_api_key);
    return{
        provider: userConfig.provider,
        apiKey,
        modelId: userConfig.model_id
    }
}

export async function deleteUserAIConfigService(userId: string) {
    validateUserId(userId);

    const deleted = await deleteUserAIConfig(userId);

    return deleted;
}