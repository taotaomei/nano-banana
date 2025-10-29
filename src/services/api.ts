import { PROVIDER_DEFAULTS } from '../data/providers'
import type { GenerateRequest, GenerateResponse } from '../types'

export async function generateImage(request: GenerateRequest): Promise<GenerateResponse> {
    const { provider } = request
    const providerDefaults = PROVIDER_DEFAULTS[provider.id] ?? PROVIDER_DEFAULTS.openrouter
    const configuredEndpoint = provider.baseUrl?.trim()
    const endpoint = configuredEndpoint || providerDefaults.baseUrl
    const configuredSelectedModel = provider.selectedModel?.trim()
    const fallbackModel = configuredSelectedModel || providerDefaults.defaultModel
    const configuredCustomModel = provider.customModel?.trim()
    const model = configuredCustomModel || fallbackModel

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
        model,
        messages
    }

    const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${provider.apiKey}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
    })

    if (!response.ok) {
        const errorText = await response.text()
        throw new Error(`${provider.name} API error: ${response.status} - ${errorText}`)
    }

    const data = await response.json()

    if (!data.choices?.[0]?.message) {
        throw new Error(`Invalid response from ${provider.name} API`)
    }

    const message = data.choices[0].message

    if (message.images?.[0]?.image_url?.url) {
        return { imageUrl: message.images[0].image_url.url }
    }

    if (typeof message.content === 'string' && message.content.startsWith('data:image/')) {
        return { imageUrl: message.content }
    }

    if (typeof message.content === 'string' && message.content.trim()) {
        throw new Error(`Model returned text instead of image: ${message.content}`)
    }

    throw new Error('Model did not return a valid image')
}
