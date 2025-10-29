/**
 * Multi-provider image generation API service
 * 
 * Supports:
 * - OpenRouter: Chat completions endpoint with image generation
 * - OpenAI: Images API endpoint
 * - Gemini: GenerateContent API with inline images
 * - Custom: Generic provider with flexible response normalization
 * 
 * Provides:
 * - generateImage: Generate images via provider-specific endpoints
 * - fetchModels: Discover available models (where supported)
 * - mapModelList: Normalize model data across providers
 */

import type { GenerateRequest, GenerateResponse, ProviderConfig, ModelInfo, FetchModelsRequest } from '../types'

const DEFAULT_OPENROUTER_URL = 'https://openrouter.ai/api/v1'
const DEFAULT_OPENROUTER_MODEL = 'google/gemini-2.5-flash-image-preview:free'

// Helper to convert data URL to base64 content
function dataURLToBase64(dataURL: string): string {
    const parts = dataURL.split(',')
    return parts.length > 1 ? parts[1] : dataURL
}

// Helper to extract MIME type from data URL
function getMimeTypeFromDataURL(dataURL: string): string {
    const match = dataURL.match(/^data:([^;]+);/)
    return match ? match[1] : 'image/jpeg'
}

// OpenRouter-specific request builder
async function generateImageOpenRouter(
    request: GenerateRequest,
    config: ProviderConfig
): Promise<GenerateResponse> {
    const messages = [
        {
            role: 'user',
            content: [
                { type: 'text', text: request.prompt },
                ...request.images.map(img => ({
                    type: 'image_url',
                    image_url: { url: img }
                }))
            ]
        }
    ]

    const payload = {
        model: config.model,
        messages
    }

    const headers: Record<string, string> = {
        'Authorization': `Bearer ${request.apikey}`,
        'Content-Type': 'application/json',
        ...config.headers
    }

    const response = await fetch(`${config.baseURL}/chat/completions`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload)
    })

    if (!response.ok) {
        const errorText = await response.text()
        throw new Error(`OpenRouter API error (${response.status}): ${errorText}`)
    }

    const data = await response.json()

    if (!data.choices?.[0]?.message) {
        throw new Error('OpenRouter: Invalid response - no message in choices')
    }

    const message = data.choices[0].message

    // Check for image in images array
    if (message.images?.[0]?.image_url?.url) {
        return { imageUrl: message.images[0].image_url.url }
    }

    // Check if content is a base64 image
    if (typeof message.content === 'string' && message.content.startsWith('data:image/')) {
        return { imageUrl: message.content }
    }

    // If text response, throw error
    if (typeof message.content === 'string' && message.content.trim()) {
        throw new Error(`OpenRouter: Model returned text instead of image: ${message.content}`)
    }

    throw new Error('OpenRouter: Model did not return a valid image')
}

// OpenAI-specific request builder
async function generateImageOpenAI(
    request: GenerateRequest,
    config: ProviderConfig
): Promise<GenerateResponse> {
    const payload: any = {
        model: config.model,
        prompt: request.prompt,
        n: 1,
        response_format: 'b64_json'
    }

    // Add images if provided
    if (request.images.length > 0) {
        payload.input_images = request.images.map(dataURL => ({
            data: dataURLToBase64(dataURL),
            mime_type: getMimeTypeFromDataURL(dataURL)
        }))
    }

    const headers: Record<string, string> = {
        'Authorization': `Bearer ${request.apikey}`,
        'Content-Type': 'application/json',
        ...config.headers
    }

    const response = await fetch(`${config.baseURL}/v1/images/generations`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload)
    })

    if (!response.ok) {
        const errorText = await response.text()
        throw new Error(`OpenAI API error (${response.status}): ${errorText}`)
    }

    const data = await response.json()

    // Handle different response formats
    if (data.data?.[0]?.b64_json) {
        return { imageUrl: `data:image/png;base64,${data.data[0].b64_json}` }
    }

    if (data.data?.[0]?.url) {
        return { imageUrl: data.data[0].url }
    }

    if (data.error) {
        throw new Error(`OpenAI: ${data.error.message || JSON.stringify(data.error)}`)
    }

    throw new Error('OpenAI: Model did not return a valid image')
}

// Gemini-specific request builder
async function generateImageGemini(
    request: GenerateRequest,
    config: ProviderConfig
): Promise<GenerateResponse> {
    const parts: any[] = [
        { text: request.prompt }
    ]

    // Add images as inline data
    request.images.forEach(dataURL => {
        parts.push({
            inline_data: {
                mime_type: getMimeTypeFromDataURL(dataURL),
                data: dataURLToBase64(dataURL)
            }
        })
    })

    const payload = {
        contents: [
            {
                parts
            }
        ],
        generationConfig: {
            temperature: 0.4,
            topK: 32,
            topP: 1,
            maxOutputTokens: 4096
        }
    }

    const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...config.headers
    }

    // Support both header-based and query-based authentication
    let url = `${config.baseURL}/v1beta/models/${config.model}:generateContent`
    
    if (config.baseURL.includes('generativelanguage.googleapis.com')) {
        // Use query parameter for official Gemini API
        url += `?key=${request.apikey}`
    } else {
        // Use header for custom endpoints
        headers['Authorization'] = `Bearer ${request.apikey}`
    }

    const response = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload)
    })

    if (!response.ok) {
        const errorText = await response.text()
        throw new Error(`Gemini API error (${response.status}): ${errorText}`)
    }

    const data = await response.json()

    // Parse candidates for image data
    if (data.candidates?.[0]?.content?.parts) {
        const parts = data.candidates[0].content.parts
        
        // Look for inline_data or text with base64
        for (const part of parts) {
            if (part.inline_data?.data) {
                const mimeType = part.inline_data.mime_type || 'image/png'
                return { imageUrl: `data:${mimeType};base64,${part.inline_data.data}` }
            }
            
            if (part.text && part.text.startsWith('data:image/')) {
                return { imageUrl: part.text }
            }
        }
        
        // If only text is returned, throw error
        const textPart = parts.find((p: any) => p.text)
        if (textPart) {
            throw new Error(`Gemini: Model returned text instead of image: ${textPart.text}`)
        }
    }

    if (data.error) {
        throw new Error(`Gemini: ${data.error.message || JSON.stringify(data.error)}`)
    }

    throw new Error('Gemini: Model did not return a valid image')
}

// Custom provider request builder
async function generateImageCustom(
    request: GenerateRequest,
    config: ProviderConfig
): Promise<GenerateResponse> {
    const payload = {
        model: config.model,
        prompt: request.prompt,
        images: request.images.map(dataURL => ({
            data: dataURLToBase64(dataURL),
            mime_type: getMimeTypeFromDataURL(dataURL)
        }))
    }

    const headers: Record<string, string> = {
        'Authorization': `Bearer ${request.apikey}`,
        'Content-Type': 'application/json',
        ...config.headers
    }

    const response = await fetch(config.baseURL, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload)
    })

    if (!response.ok) {
        const errorText = await response.text()
        throw new Error(`Custom provider error (${response.status}): ${errorText}`)
    }

    const data = await response.json()

    // Try to normalize various response formats
    if (data.imageUrl || data.image_url) {
        return { imageUrl: data.imageUrl || data.image_url }
    }

    if (data.data?.url) {
        return { imageUrl: data.data.url }
    }

    if (data.data?.b64_json) {
        return { imageUrl: `data:image/png;base64,${data.data.b64_json}` }
    }

    if (data.image && typeof data.image === 'string') {
        if (data.image.startsWith('data:image/')) {
            return { imageUrl: data.image }
        }
        return { imageUrl: `data:image/png;base64,${data.image}` }
    }

    if (data.error) {
        throw new Error(`Custom provider: ${data.error.message || JSON.stringify(data.error)}`)
    }

    throw new Error('Custom provider: Unable to extract image from response. Expected { imageUrl: string } or similar format.')
}

// Main generateImage function with provider routing
export async function generateImage(request: GenerateRequest): Promise<GenerateResponse> {
    // Default to OpenRouter for backward compatibility
    const config: ProviderConfig = request.providerConfig || {
        provider: 'openrouter',
        baseURL: DEFAULT_OPENROUTER_URL,
        model: DEFAULT_OPENROUTER_MODEL
    }

    try {
        switch (config.provider) {
            case 'openrouter':
                return await generateImageOpenRouter(request, config)
            case 'openai':
                return await generateImageOpenAI(request, config)
            case 'gemini':
                return await generateImageGemini(request, config)
            case 'custom':
                return await generateImageCustom(request, config)
            default:
                throw new Error(`Unknown provider: ${config.provider}`)
        }
    } catch (error) {
        if (error instanceof Error) {
            throw new Error(`[${config.provider}] ${error.message}`)
        }
        throw error
    }
}

// Fetch models from OpenRouter
async function fetchModelsOpenRouter(apikey: string, config: ProviderConfig): Promise<ModelInfo[]> {
    const headers: Record<string, string> = {
        'Authorization': `Bearer ${apikey}`,
        'Content-Type': 'application/json',
        ...config.headers
    }

    const response = await fetch(`${config.baseURL}/models`, {
        method: 'GET',
        headers
    })

    if (!response.ok) {
        const errorText = await response.text()
        throw new Error(`OpenRouter models API error (${response.status}): ${errorText}`)
    }

    const data = await response.json()

    if (!data.data || !Array.isArray(data.data)) {
        throw new Error('OpenRouter: Invalid models response format')
    }

    return mapModelList(data.data, 'openrouter')
}

// Fetch models from OpenAI
async function fetchModelsOpenAI(apikey: string, config: ProviderConfig): Promise<ModelInfo[]> {
    const headers: Record<string, string> = {
        'Authorization': `Bearer ${apikey}`,
        'Content-Type': 'application/json',
        ...config.headers
    }

    const response = await fetch(`${config.baseURL}/v1/models`, {
        method: 'GET',
        headers
    })

    if (!response.ok) {
        const errorText = await response.text()
        throw new Error(`OpenAI models API error (${response.status}): ${errorText}`)
    }

    const data = await response.json()

    if (!data.data || !Array.isArray(data.data)) {
        throw new Error('OpenAI: Invalid models response format')
    }

    return mapModelList(data.data, 'openai')
}

// Fetch models from Gemini
async function fetchModelsGemini(apikey: string, config: ProviderConfig): Promise<ModelInfo[]> {
    const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...config.headers
    }

    let url = `${config.baseURL}/v1beta/models`
    
    if (config.baseURL.includes('generativelanguage.googleapis.com')) {
        url += `?key=${apikey}`
    } else {
        headers['Authorization'] = `Bearer ${apikey}`
    }

    const response = await fetch(url, {
        method: 'GET',
        headers
    })

    if (!response.ok) {
        const errorText = await response.text()
        throw new Error(`Gemini models API error (${response.status}): ${errorText}`)
    }

    const data = await response.json()

    if (!data.models || !Array.isArray(data.models)) {
        throw new Error('Gemini: Invalid models response format')
    }

    return mapModelList(data.models, 'gemini')
}

// Map model list from provider-specific format to shared format
export function mapModelList(models: any[], provider: string): ModelInfo[] {
    return models.map(model => {
        switch (provider) {
            case 'openrouter':
                return {
                    id: model.id || model.name || '',
                    label: model.name || model.id || '',
                    description: model.description || model.context_length ? `Context: ${model.context_length}` : undefined
                }
            case 'openai':
                return {
                    id: model.id || '',
                    label: model.id || '',
                    description: model.owned_by ? `Owner: ${model.owned_by}` : undefined
                }
            case 'gemini':
                return {
                    id: model.name || model.id || '',
                    label: model.displayName || model.name || model.id || '',
                    description: model.description || undefined
                }
            default:
                return {
                    id: model.id || model.name || '',
                    label: model.name || model.label || model.id || '',
                    description: model.description || undefined
                }
        }
    }).filter(model => model.id)
}

// Main fetchModels function with provider routing
export async function fetchModels(request: FetchModelsRequest): Promise<ModelInfo[]> {
    const { apikey, providerConfig } = request

    try {
        switch (providerConfig.provider) {
            case 'openrouter':
                return await fetchModelsOpenRouter(apikey, providerConfig)
            case 'openai':
                return await fetchModelsOpenAI(apikey, providerConfig)
            case 'gemini':
                return await fetchModelsGemini(apikey, providerConfig)
            case 'custom':
                throw new Error('Custom provider does not support model discovery')
            default:
                throw new Error(`Unknown provider: ${providerConfig.provider}`)
        }
    } catch (error) {
        if (error instanceof Error) {
            throw new Error(`[${providerConfig.provider}] ${error.message}`)
        }
        throw error
    }
}
