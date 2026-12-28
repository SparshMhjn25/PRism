import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenAI } from "@google/genai";
import OpenAI from "openai";
import type { ProviderType } from "../types/aiConfig.js";

interface AIModel {
    id: string;
    name: string;
    recommended: boolean;
}

const recommendation = {
    'anthropic': "claude-sonnet-4-5",
    'gemini': "models/gemini-3.8-flash",
    'nvidia': "poolside/laguna-xs-2.1"
}

async function getAnthropicModels(apiKey: string): Promise<AIModel[]>{
    const client = new Anthropic({ apiKey });
    const models: AIModel[] = [];

    for await (const model of client.models.list()){
        if(model.lifecycle === "active"){
            models.push({ id: model.id, name: model.display_name, recommended: false});
        }
    }
    return models;
}

async function getGeminiModels(apiKey: string): Promise<AIModel[]>{
    const client = new GoogleGenAI({ apiKey });
    const models: AIModel[] = [];
    const list = await client.models.list();

    for await (const model of list){
        const modelId = model.name?.toLowerCase() ?? "";
        if(model.supportedActions?.includes('generateContent') && model.name && model.displayName && (modelId.startsWith("models/gemini-") || modelId.startsWith("models/gemma-")) && !modelId.includes("-image") && !modelId.includes("nano-banana")){
            models.push({ id: model.name, name: model.displayName, recommended: false});
        }
    }
    return models;
}



async function getNvidiaModels(apiKey: string): Promise<AIModel[]> {
    if (!/^nvapi-[A-Za-z0-9_-]+$/.test(apiKey.trim())) {
        throw new Error("Invalid NVIDIA API key format. Expected a key beginning with 'nvapi-'.");
    }

    const recommendedModels = new Set([
        "poolside/laguna-xs-2.1",
        "nvidia/nemotron-3.5-bolt-e4b",
        "nvidia/nemotron-3.5-lightning-30b-a3b"
    ]);

    const client = new OpenAI({
        apiKey: apiKey.trim(),
        baseURL: "https://integrate.api.nvidia.com/v1"
    });

    const models: AIModel[] = [];
    const list = await client.models.list();

    for await (const model of list) {
        if (recommendedModels.has(model.id) && (!model.shutdown_date || new Date(model.shutdown_date) > new Date())) {
            models.push({id: model.id, name: model.id, recommended: false});
        }
    }

    return models;
}


export async function getAvailableModels(provider: ProviderType, apiKey: string): Promise<AIModel[]> {
    let models: AIModel[];

    switch (provider) {
        case "anthropic":
            models = await getAnthropicModels(apiKey);
            break;

        case "gemini":
            models = await getGeminiModels(apiKey);
            break;

        case "nvidia":
            models = await getNvidiaModels(apiKey);
            break;

        default:
            throw new Error("Unsupported AI provider");
    }

    return models.map(model => ({
        ...model,
        recommended: model.id === recommendation[provider]
    }));
}

