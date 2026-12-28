import type { Request, Response } from "express";
import { deleteUserAIConfigService, getDecryptedUserAIConfigService, getUserAIConfigMetadataService, saveUserAIConfigService} from "../services/userAIConfigService.js";
import { supportedProviders, type ProviderType } from "../types/aiConfig.js";
import { getAvailableModels } from "../services/aiModelDiscoveryService.js";

function isValidProvider(provider: string): provider is ProviderType {
    return supportedProviders.includes(provider as ProviderType);
}

export async function saveUserAIConfigController(req: Request, res: Response){
    const userId = req.session.userId;
    if(!userId || typeof userId  !== 'string'){
        return res.status(401).send("Unauthenticated user");
    }
    const provider = req.body.provider;

    if (typeof provider !== "string" || !isValidProvider(provider)) {
        return res.status(400).json({ error: "Invalid AI provider" });
    }
    const apiKey = req.body.apiKey;
    if (apiKey !== undefined && typeof apiKey !== "string") {
        return res.status(400).json({ error: "Invalid API key" });
    }
    const modelId = req.body.modelId;
    if (typeof modelId !== "string" || modelId.trim().length === 0) {
        return res.status(400).json({ error: "Invalid model ID" });
    }
    try{
        const savedConfig = await saveUserAIConfigService(userId, provider, modelId, apiKey);
        return res.status(200).json(savedConfig);
    }catch (error) {
        console.error("Failed to save AI configuration:", error);

        if (error instanceof Error) {
            const clientErrors = [
                "Invalid API key",
                "API key is required for initial configuration",
                "A new API key is required when changing providers",
                "Invalid AI provider",
                "Invalid model ID"
            ];

            if (clientErrors.includes(error.message)) {
                return res.status(400).json({ error: error.message });
            }
        }

        return res.status(500).json({
            error: "Internal server error"
        });
    }
}    

export async function getUserAIConfigController(req: Request, res: Response){
    const userId = req.session.userId;
    if(!userId || typeof userId  !== 'string'){
        return res.status(401).send("Unauthenticated user");
    }

    try{
        const userConfig = await getUserAIConfigMetadataService(userId);
        return res.status(200).json(userConfig);
    }catch(error){
        if (error instanceof Error && error.message === "User Configuration Unavailable") {
            return res.status(404).json({
                error: "AI configuration not found"
            });
        }
        console.error("Failed to retrieve AI configuration:", error);

        return res.status(500).json({
            error: "Internal server error"
        });
    }
}

export async function deleteUserAIConfigController(req: Request, res: Response){
    const userId = req.session.userId;
    if(!userId || typeof userId !== 'string'){
        return res.status(401).send("Unauthenticated user");
    }
    try{
        const deleted = await deleteUserAIConfigService(userId);
        if(!deleted){
            return res.status(404).json({
                error: "AI configuration not found"
            });
        }
        return res.status(204).end();
    }catch(error){
        console.error("Failed to delete AI configuration:", error);
        return res.status(500).json({
            error: "Internal server error"
        });
    }
}

export async function getAvailableModelsController(req: Request, res: Response){
    const userId = req.session.userId;
    if(!userId || typeof userId !== 'string'){
        return res.status(401).send("Unauthenticated user");
    }

    const provider = req.body.provider;
    if (typeof provider !== "string" || !isValidProvider(provider)) {
        return res.status(400).json({ error: "Invalid AI provider" });
    }

    const apiKey = req.body.apiKey;
    if(typeof apiKey !== "string" || apiKey.trim().length === 0){
        return res.status(400).json({ error: "Invalid API key" });
    }
    try{
        const models = await getAvailableModels(provider, apiKey);
        return res.status(200).json({ models });
    }catch(error){
        return res.status(400).json({
            error: "Unable to retrieve models. Check your API key and try again."
        });
    }
}

export async function getSavedConfigModelsController(req: Request, res: Response){
    const userId = req.session.userId;
    if(!userId || typeof userId !== 'string'){
        return res.status(401).send("Unauthenticated user");
    }

    try{
        const decryptedConfig = await getDecryptedUserAIConfigService(userId);
        const models = await getAvailableModels(decryptedConfig.provider, decryptedConfig.apiKey);
        return res.status(200).json({ models });
    }catch(error){
        console.error("Failed to discover models using saved configuration:", error);

        if (error instanceof Error && error.message === "User Configuration Unavailable") {
            return res.status(404).json({
                error: "AI configuration not found"
            });
        }

        return res.status(400).json({
            error: "Unable to retrieve models using your saved API key."
        });

    }
}