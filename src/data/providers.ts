import type { ProviderInfo, Provider } from '../types'

export const providerInfoMap: Record<Provider, ProviderInfo> = {
    openrouter: {
        id: 'openrouter',
        name: 'OpenRouter',
        defaultBaseUrl: 'https://openrouter.ai/api/v1',
        helpText: 'OpenRouter聚合了多个AI模型供应商，支持图像生成模型',
        docUrl: 'https://openrouter.ai/docs',
        modelsEndpoint: '/models'
    },
    openai: {
        id: 'openai',
        name: 'OpenAI',
        defaultBaseUrl: 'https://api.openai.com/v1',
        helpText: 'OpenAI官方API，支持GPT-4 Vision等多模态模型',
        docUrl: 'https://platform.openai.com/docs',
        modelsEndpoint: '/models'
    },
    gemini: {
        id: 'gemini',
        name: 'Google Gemini',
        defaultBaseUrl: 'https://generativelanguage.googleapis.com/v1beta',
        helpText: 'Google的多模态AI模型，支持图像生成和理解',
        docUrl: 'https://ai.google.dev/docs',
        modelsEndpoint: '/models'
    },
    custom: {
        id: 'custom',
        name: '自定义',
        defaultBaseUrl: '',
        helpText: '使用自定义API端点，兼容OpenAI格式的API',
        docUrl: '',
        modelsEndpoint: '/models'
    }
}

export const providers: Provider[] = ['openrouter', 'openai', 'gemini', 'custom']
