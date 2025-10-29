<template>
    <div class="min-h-screen bg-gradient-to-br from-yellow-200 via-yellow-300 to-orange-200 text-gray-900 relative overflow-hidden">
        <div class="absolute top-10 left-10 text-6xl opacity-20 animate-bounce">🍌</div>
        <div class="absolute top-32 right-20 text-4xl opacity-30 animate-pulse">🍌</div>
        <div class="absolute bottom-20 left-32 text-5xl opacity-25 animate-bounce delay-1000">🍌</div>
        <div class="absolute bottom-40 right-10 text-3xl opacity-20 animate-pulse delay-500">🍌</div>

        <div class="container mx-auto px-3 py-4 relative z-10">
            <div class="relative mb-6">
                <div class="bg-gradient-to-r from-orange-400 to-yellow-500 rounded-lg p-6 border-4 border-black shadow-lg">
                    <div class="text-center">
                        <h1 class="text-4xl font-black text-white mb-1 flex items-center justify-center gap-2">
                            🍌 Nano<br />
                            <span class="text-yellow-100 text-5xl">Banana</span>
                        </h1>
                        <p class="text-white text-base font-medium">上传你的图片，我来创造艺术！</p>
                    </div>
                </div>
            </div>

            <div class="mb-6">
                <div class="flex justify-center">
                    <button
                        @click="showApiSettings = !showApiSettings"
                        :class="[
                            'px-6 py-3 rounded-lg border-4 border-black font-bold text-sm transition-all flex items-center gap-2 shadow-lg',
                            isProviderConfigured ? 'bg-green-400 text-white hover:bg-green-500' : 'bg-red-400 text-white hover:bg-red-500 animate-pulse'
                        ]"
                    >
                        <span>🔑</span>
                        <span v-if="!isProviderConfigured">需要配置API提供商</span>
                        <span v-else>{{ currentProviderName }} 已配置</span>
                        <svg :class="['w-4 h-4 transition-transform', showApiSettings ? 'rotate-180' : '']" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
                        </svg>
                    </button>
                </div>

                <div v-if="showApiSettings" class="mt-4 max-w-2xl mx-auto">
                    <ApiSettingsPanel
                        v-model="providerConfig"
                        @modelsUpdated="handleModelsUpdated"
                        @modelsError="handleModelsError"
                    />
                </div>
            </div>

            <div class="grid lg:grid-cols-2 gap-4 lg:gap-6 mb-6 lg:items-stretch min-h-[400px]">
                <div class="flex flex-col h-full">
                    <div class="bg-pink-400 text-white font-bold px-4 py-2 rounded-t-lg border-4 border-black border-b-0 flex items-center gap-2">🍌 1. 上传图片</div>
                    <div class="flex-1">
                        <ImageUpload v-model="selectedImages" />
                    </div>
                </div>

                <div class="flex flex-col h-full">
                    <div class="bg-gradient-to-r from-green-400 to-blue-500 text-white font-bold px-4 py-2 rounded-t-lg border-4 border-black border-b-0 flex items-center gap-2">
                        🎨 2. 选择风格或自定义提示词
                    </div>
                    <div class="flex-1">
                        <StylePromptSelector v-model:selectedStyle="selectedStyle" v-model:customPrompt="customPrompt" :templates="styleTemplates" />
                    </div>
                </div>
            </div>

            <div class="mb-6">
                <GenerateButton :loading="isLoading" :disabled="!canGenerate" @click="handleGenerate" />
            </div>

            <div class="w-full">
                <div class="bg-black text-white font-bold px-4 py-2 rounded-t-lg border-4 border-black border-b-0 flex items-center gap-2">✨ 3. 生成结果</div>
                <ResultDisplay :result="result" :loading="isLoading" :error="error" />
            </div>
        </div>

        <Footer />
    </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import ApiSettingsPanel from './components/ApiSettingsPanel.vue'
import ImageUpload from './components/ImageUpload.vue'
import StylePromptSelector from './components/StylePromptSelector.vue'
import GenerateButton from './components/GenerateButton.vue'
import ResultDisplay from './components/ResultDisplay.vue'
import Footer from './components/Footer.vue'
import { generateImage } from './services/api'
import { styleTemplates } from './data/templates'
import { providerInfoMap } from './data/providers'
import { LocalStorage } from './utils/storage'
import type { GenerateRequest, ProviderConfig, Model } from './types'

const selectedImages = ref<string[]>([])
const selectedStyle = ref('')
const customPrompt = ref('')
const isLoading = ref(false)
const result = ref<string | null>(null)
const error = ref<string | null>(null)
const showApiSettings = ref(false)

const providerConfig = ref<ProviderConfig>({
    provider: 'openrouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    apiKey: '',
    selectedModel: '',
    customModel: ''
})

const availableModels = ref<Model[]>([])

const currentProviderName = computed(() => {
    return providerInfoMap[providerConfig.value.provider].name
})

const isProviderConfigured = computed(() => {
    return (
        providerConfig.value.baseUrl.trim() &&
        providerConfig.value.apiKey.trim() &&
        (providerConfig.value.selectedModel || providerConfig.value.customModel.trim())
    )
})

const effectiveModel = computed(() => {
    return providerConfig.value.customModel.trim() || providerConfig.value.selectedModel
})

const canGenerate = computed(() => 
    isProviderConfigured.value &&
    selectedImages.value.length > 0 &&
    (selectedStyle.value || customPrompt.value.trim()) &&
    !isLoading.value
)

onMounted(() => {
    const savedProvider = LocalStorage.getSelectedProvider()
    if (savedProvider) {
        providerConfig.value.provider = savedProvider
        const savedConfig = LocalStorage.getProviderConfig(savedProvider)
        if (savedConfig) {
            providerConfig.value = savedConfig
        } else {
            providerConfig.value.baseUrl = providerInfoMap[savedProvider].defaultBaseUrl
        }
    }

    const legacyApiKey = LocalStorage.getApiKey()
    if (legacyApiKey && !providerConfig.value.apiKey) {
        providerConfig.value.apiKey = legacyApiKey
        providerConfig.value.baseUrl = providerInfoMap.openrouter.defaultBaseUrl
        providerConfig.value.customModel = 'google/gemini-2.5-flash-image-preview:free'
        LocalStorage.saveProviderConfig(providerConfig.value.provider, providerConfig.value)
        LocalStorage.saveSelectedProvider(providerConfig.value.provider)
    }

    if (!isProviderConfigured.value) {
        showApiSettings.value = true
    }
})

watch(
    providerConfig,
    (newConfig) => {
        LocalStorage.saveProviderConfig(newConfig.provider, newConfig)
        LocalStorage.saveSelectedProvider(newConfig.provider)

        if (isProviderConfigured.value && showApiSettings.value) {
            setTimeout(() => {
                showApiSettings.value = false
            }, 1500)
        }
    },
    { deep: true }
)

watch([selectedStyle, customPrompt], () => {
    if (result.value || error.value) {
        result.value = null
        error.value = null
    }
})

const handleModelsUpdated = (models: Model[]) => {
    availableModels.value = models
}

const handleModelsError = (errorMessage: string) => {
    console.error('Models fetch error:', errorMessage)
}

const handleGenerate = async () => {
    if (!canGenerate.value) return

    isLoading.value = true
    error.value = null
    result.value = null

    try {
        const prompt = selectedStyle.value 
            ? styleTemplates.find(t => t.id === selectedStyle.value)?.prompt || customPrompt.value 
            : customPrompt.value

        if (!effectiveModel.value) {
            throw new Error('请选择或输入一个模型')
        }

        const request: GenerateRequest = {
            prompt,
            images: selectedImages.value,
            provider: providerConfig.value.provider,
            baseUrl: providerConfig.value.baseUrl,
            apiKey: providerConfig.value.apiKey,
            model: effectiveModel.value
        }

        const response = await generateImage(request)
        result.value = response.imageUrl
    } catch (err) {
        error.value = err instanceof Error ? err.message : '生成失败'
        result.value = null
    } finally {
        isLoading.value = false
    }
}
</script>
