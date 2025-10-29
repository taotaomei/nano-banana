export type Provider = 'openrouter' | 'openai' | 'gemini' | 'custom'

export interface ProviderConfig {
    provider: Provider
    baseURL: string
    model: string
    headers?: Record<string, string>
}

export interface GenerateRequest {
    prompt: string
    images: string[]
    apikey: string
    providerConfig?: ProviderConfig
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

export interface ModelInfo {
    id: string
    label: string
    description?: string
}

export interface FetchModelsRequest {
    apikey: string
    providerConfig: ProviderConfig
}
