export const supportedProviders = ['anthropic', 'gemini', 'nvidia'] as const;

export type ProviderType = typeof supportedProviders[number];

export type UserAIConfig = {
    provider: ProviderType;
    apiKey: string;
    modelId: string;
};