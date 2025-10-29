import type { ProviderConfig, ProviderDefaults, ProviderId } from '../types'

export const DEFAULT_PROVIDER_ID: ProviderId = 'openrouter'

export const PROVIDER_DEFAULTS: ProviderDefaults = {
    openrouter: {
        id: 'openrouter',
        name: 'OpenRouter',
        baseUrl: 'https://openrouter.ai/api/v1/chat/completions',
        documentationUrl: 'https://openrouter.ai/docs',
        defaultModel: 'google/gemini-2.5-flash-image-preview:free'
    },
    openai: {
        id: 'openai',
        name: 'OpenAI',
        baseUrl: 'https://api.openai.com/v1/chat/completions',
        documentationUrl: 'https://platform.openai.com/docs/api-reference',
        defaultModel: 'gpt-image-1'
    },
    gemini: {
        id: 'gemini',
        name: 'Google Gemini',
        baseUrl: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent',
        documentationUrl: 'https://ai.google.dev/gemini-api/docs',
        defaultModel: 'models/gemini-1.5-flash'
    },
    custom: {
        id: 'custom',
        name: 'Custom Provider',
        baseUrl: 'https://api.customprovider.com/v1/chat/completions',
        documentationUrl: 'https://example.com/docs',
        defaultModel: 'your-model-id',
        supportsCustomModels: true
    }
}

export const PROVIDER_IDS = Object.keys(PROVIDER_DEFAULTS) as ProviderId[]

export const isProviderId = (value: unknown): value is ProviderId => {
    if (typeof value !== 'string') return false

    return (PROVIDER_IDS as readonly string[]).includes(value)
}

export const createDefaultProviderConfig = (id: ProviderId): ProviderConfig => {
    const metadata = PROVIDER_DEFAULTS[id]

    return {
        id,
        name: metadata.name,
        baseUrl: metadata.baseUrl,
        apiKey: '',
        selectedModel: metadata.defaultModel,
        customModel: metadata.supportsCustomModels ? '' : undefined
    }
}
