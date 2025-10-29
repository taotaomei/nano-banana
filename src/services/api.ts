import type { GenerateRequest, GenerateResponse, Model, ModelsResponse, Provider } from '../types'

export async function fetchModels(
    provider: Provider,
    baseUrl: string,
    apiKey: string
): Promise<Model[]> {
    if (!baseUrl || !apiKey) {
        throw new Error('Base URL and API key are required')
    }

    let endpoint = `${baseUrl}/models`
    const headers: Record<string, string> = {
        'Content-Type': 'application/json'
    }

    if (provider === 'gemini') {
        endpoint = `${baseUrl}/models?key=${apiKey}`
    } else if (provider === 'openrouter') {
        headers['Authorization'] = `Bearer ${apiKey}`
        headers['HTTP-Referer'] = window.location.origin
        headers['X-Title'] = 'Nano Banana'
    } else {
        headers['Authorization'] = `Bearer ${apiKey}`
    }

    try {
        const response = await fetch(endpoint, {
            method: 'GET',
            headers
        })

        if (!response.ok) {
            const errorText = await response.text()
            throw new Error(`Failed to fetch models: ${response.status} - ${errorText}`)
        }

        const data = await response.json()

        if (provider === 'gemini') {
            return (data.models || []).map((model: any) => ({
                id: model.name?.replace('models/', '') || model.name,
                name: model.displayName || model.name
            }))
        }

        if (data.data && Array.isArray(data.data)) {
            return data.data.map((model: any) => ({
                id: model.id,
                name: model.name || model.id,
                created: model.created
            }))
        }

        return []
    } catch (error) {
        console.error('Error fetching models:', error)
        throw error
    }
}

export async function generateImage(request: GenerateRequest): Promise<GenerateResponse> {
    const { provider, baseUrl, apiKey, model, prompt, images } = request

    if (!baseUrl || !apiKey || !model) {
        throw new Error('Provider configuration incomplete')
    }

    if (provider === 'gemini') {
        return generateImageGemini(request)
    }

    return generateImageOpenAICompatible(request)
}

async function generateImageOpenAICompatible(request: GenerateRequest): Promise<GenerateResponse> {
    const { baseUrl, apiKey, model, prompt, images } = request

    const messages = [
        {
            role: 'user',
            content: [
                { type: 'text', text: prompt },
                ...images.map(img => ({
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

    const endpoint = `${baseUrl}/chat/completions`
    const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
            ...(request.provider === 'openrouter' && {
                'HTTP-Referer': window.location.origin,
                'X-Title': 'Nano Banana'
            })
        },
        body: JSON.stringify(payload)
    })

    if (!response.ok) {
        const errorText = await response.text()
        throw new Error(`API error: ${response.status} - ${errorText}`)
    }

    const data = await response.json()

    if (!data.choices?.[0]?.message) {
        throw new Error('Invalid response from API')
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

async function generateImageGemini(request: GenerateRequest): Promise<GenerateResponse> {
    const { baseUrl, apiKey, model, prompt, images } = request

    const parts = [
        { text: prompt },
        ...images.map(img => {
            const base64Data = img.split(',')[1]
            const mimeType = img.match(/data:([^;]+);/)?.[1] || 'image/jpeg'
            return {
                inline_data: {
                    mime_type: mimeType,
                    data: base64Data
                }
            }
        })
    ]

    const payload = {
        contents: [
            {
                parts
            }
        ]
    }

    const endpoint = `${baseUrl}/models/${model}:generateContent?key=${apiKey}`
    const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
    })

    if (!response.ok) {
        const errorText = await response.text()
        throw new Error(`Gemini API error: ${response.status} - ${errorText}`)
    }

    const data = await response.json()

    if (!data.candidates?.[0]?.content?.parts?.[0]) {
        throw new Error('Invalid response from Gemini API')
    }

    const part = data.candidates[0].content.parts[0]

    if (part.inline_data?.data) {
        const mimeType = part.inline_data.mime_type || 'image/jpeg'
        return { imageUrl: `data:${mimeType};base64,${part.inline_data.data}` }
    }

    if (part.text) {
        throw new Error(`Gemini returned text instead of image: ${part.text}`)
    }

    throw new Error('Gemini did not return a valid image')
}
