export type ProviderId = 'openrouter' | 'openai' | 'gemini' | 'custom'

export interface ProviderConfig {
    id: ProviderId
    name: string
    baseUrl: string
    apiKey: string
    selectedModel: string
    customModel?: string
}

export interface ProviderMetadata {
    id: ProviderId
    name: string
    baseUrl: string
    documentationUrl: string
    defaultModel: string
    supportsCustomModels?: boolean
}

export type ProviderDefaults = Record<ProviderId, ProviderMetadata>
export type ProviderConfigMap = Record<ProviderId, ProviderConfig>

export interface GenerateRequest {
    prompt: string
    images: string[]
    provider: ProviderConfig
}

export interface GenerateResponse {
    imageUrl: string
}

export interface StyleTemplate {
    id: string
    title: string
    prompt: string
    image: string
    description: string
}
