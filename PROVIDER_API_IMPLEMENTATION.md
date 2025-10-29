# Provider API Implementation Summary

## Overview
Implemented multi-provider support for image generation APIs with backward compatibility.

## Types Added (src/types/index.ts)
- `Provider`: Union type for 'openrouter' | 'openai' | 'gemini' | 'custom'
- `ProviderConfig`: Configuration interface with provider, baseURL, model, and optional headers
- `GenerateRequest`: Extended with optional providerConfig field
- `ModelInfo`: Shared model metadata format (id, label, description)
- `FetchModelsRequest`: Request structure for model discovery

## API Service Features (src/services/api.ts)

### Provider-Specific Generation Functions
1. **OpenRouter**: 
   - Chat completions endpoint with image array support
   - Handles custom headers (HTTP-Referer, X-Title)
   - Normalizes response from images array or base64 content

2. **OpenAI**: 
   - Images API endpoint (/v1/images/generations)
   - Converts data URLs to base64 with MIME types
   - Supports both b64_json and URL responses

3. **Gemini**: 
   - GenerateContent API with inline image data
   - Supports both query-param (?key=) and header auth
   - Parses candidates array for inline_data or text responses

4. **Custom**: 
   - Generic endpoint support
   - Flexible response normalization
   - Clear error messages for unsupported formats

### Model Discovery Functions
- `fetchModels()`: Routes to provider-specific model listing endpoints
- `mapModelList()`: Normalizes model data across providers
- Graceful error handling for providers without discovery (custom)

### Helper Functions
- `dataURLToBase64()`: Extracts base64 content from data URLs
- `getMimeTypeFromDataURL()`: Extracts MIME type from data URLs

### Error Handling
- All errors prefixed with provider name: `[provider] error message`
- HTTP status codes included in error messages
- Provider-specific error context preserved

### Backward Compatibility
- Defaults to OpenRouter when no providerConfig provided
- Uses DEFAULT_OPENROUTER_URL and DEFAULT_OPENROUTER_MODEL
- Existing code continues to work without modifications

## Testing
- Build passes successfully
- Type checking validates all interfaces
- Backward compatible with existing App.vue integration

## Usage Examples

### Default (OpenRouter)
```typescript
const response = await generateImage({
    prompt: 'Generate an image',
    images: ['data:image/png;base64,...'],
    apikey: 'sk-...'
})
```

### With OpenAI
```typescript
const response = await generateImage({
    prompt: 'Generate an image',
    images: ['data:image/png;base64,...'],
    apikey: 'sk-...',
    providerConfig: {
        provider: 'openai',
        baseURL: 'https://api.openai.com',
        model: 'dall-e-3'
    }
})
```

### Fetch Models
```typescript
const models = await fetchModels({
    apikey: 'sk-...',
    providerConfig: {
        provider: 'openrouter',
        baseURL: 'https://openrouter.ai/api/v1',
        model: 'any'
    }
})
```
