export interface GenerateRequest {
    prompt: string
    images: string[]
    provider: Provider
    baseUrl: string
    apiKey: string
    model: string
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

export type Provider = 'openrouter' | 'openai' | 'gemini' | 'custom'

export interface ProviderConfig {
    provider: Provider
    baseUrl: string
    apiKey: string
    selectedModel: string
    customModel: string
}

export interface ProviderInfo {
    id: Provider
    name: string
    defaultBaseUrl: string
    helpText: string
    docUrl: string
    modelsEndpoint: string
}

export interface Model {
    id: string
    name?: string
    created?: number
}

export interface ModelsResponse {
    data: Model[]
}
