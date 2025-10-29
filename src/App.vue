<template>
    <div class="min-h-screen bg-gradient-to-br from-yellow-200 via-yellow-300 to-orange-200 text-gray-900 relative overflow-hidden">
        <!-- 香蕉装饰元素 -->
        <div class="absolute top-10 left-10 text-6xl opacity-20 animate-bounce">🍌</div>
        <div class="absolute top-32 right-20 text-4xl opacity-30 animate-pulse">🍌</div>
        <div class="absolute bottom-20 left-32 text-5xl opacity-25 animate-bounce delay-1000">🍌</div>
        <div class="absolute bottom-40 right-10 text-3xl opacity-20 animate-pulse delay-500">🍌</div>

        <div class="container mx-auto px-3 py-4 relative z-10">
            <!-- Header -->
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

            <!-- API设置区域 -->
            <div class="mb-6">
                <div class="flex justify-center">
                    <button
                        @click="showApiSettings = !showApiSettings"
                        :class="[
                            'px-6 py-3 rounded-lg border-4 border-black font-bold text-sm transition-all flex items-center gap-2 shadow-lg',
                            apiKey ? 'bg-green-400 text-white hover:bg-green-500' : 'bg-red-400 text-white hover:bg-red-500 animate-pulse'
                        ]"
                    >
                        <span>🔑</span>
                        <span v-if="!apiKey">需要配置API密钥</span>
                        <span v-else>API密钥已配置</span>
                        <svg :class="['w-4 h-4 transition-transform', showApiSettings ? 'rotate-180' : '']" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
                        </svg>
                    </button>
                </div>

                <!-- API设置折叠面板 -->
                <div v-if="showApiSettings" class="mt-4 max-w-2xl mx-auto">
                    <ApiKeyInput v-model="apiKey" />
                </div>
            </div>

            <!-- 主要内容区域：左右布局 -->
            <div class="grid lg:grid-cols-2 gap-4 lg:gap-6 mb-6 lg:items-stretch min-h-[400px]">
                <!-- 左侧：上传图片 -->
                <div class="flex flex-col h-full">
                    <div class="bg-pink-400 text-white font-bold px-4 py-2 rounded-t-lg border-4 border-black border-b-0 flex items-center gap-2">🍌 1. 上传图片</div>
                    <div class="flex-1">
                        <ImageUpload v-model="selectedImages" />
                    </div>
                </div>

                <!-- 右侧：选择风格或自定义提示词 -->
                <div class="flex flex-col h-full">
                    <div class="bg-gradient-to-r from-green-400 to-blue-500 text-white font-bold px-4 py-2 rounded-t-lg border-4 border-black border-b-0 flex items-center gap-2">
                        🎨 2. 选择风格或自定义提示词
                    </div>
                    <div class="flex-1">
                        <StylePromptSelector v-model:selectedStyle="selectedStyle" v-model:customPrompt="customPrompt" :templates="styleTemplates" />
                    </div>
                </div>
            </div>

            <!-- 生成按钮 -->
            <div class="mb-6">
                <GenerateButton :loading="isLoading" :disabled="!canGenerate" @click="handleGenerate" />
            </div>

            <!-- 生成结果区域：全宽 -->
            <div class="w-full">
                <div class="bg-black text-white font-bold px-4 py-2 rounded-t-lg border-4 border-black border-b-0 flex items-center gap-2">✨ 3. 生成结果</div>
                <ResultDisplay :result="result" :loading="isLoading" :error="error" />
            </div>
        </div>

        <!-- Footer -->
        <Footer />
    </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, watch } from 'vue'
import ApiKeyInput from './components/ApiKeyInput.vue'
import ImageUpload from './components/ImageUpload.vue'
import StylePromptSelector from './components/StylePromptSelector.vue'
import GenerateButton from './components/GenerateButton.vue'
import ResultDisplay from './components/ResultDisplay.vue'
import Footer from './components/Footer.vue'
import { generateImage } from './services/api'
import { styleTemplates } from './data/templates'
import { DEFAULT_PROVIDER_ID, createDefaultProviderConfig } from './data/providers'
import { LocalStorage } from './utils/storage'
import type { GenerateRequest, ProviderConfig, ProviderId } from './types'

const selectedProviderId = ref<ProviderId>(DEFAULT_PROVIDER_ID)
const providerConfig = ref<ProviderConfig>(createDefaultProviderConfig(DEFAULT_PROVIDER_ID))
const apiKey = ref(providerConfig.value.apiKey)
const selectedImages = ref<string[]>([])
const selectedStyle = ref('')
const customPrompt = ref('')
const isLoading = ref(false)
const result = ref<string | null>(null)
const error = ref<string | null>(null)
const showApiSettings = ref(false)
let hideSettingsTimeout: number | undefined

onMounted(() => {
    const storedProviderId = LocalStorage.getSelectedProviderId()
    selectedProviderId.value = storedProviderId

    const storedConfig = LocalStorage.getProviderConfig(storedProviderId)
    providerConfig.value = { ...storedConfig }
    apiKey.value = storedConfig.apiKey

    showApiSettings.value = !apiKey.value.trim()
})

watch(
    selectedProviderId,
    newProviderId => {
        LocalStorage.setSelectedProviderId(newProviderId)
        const storedConfig = LocalStorage.getProviderConfig(newProviderId)
        providerConfig.value = { ...storedConfig }

        if (apiKey.value !== storedConfig.apiKey) {
            apiKey.value = storedConfig.apiKey
        }

        if (!storedConfig.apiKey.trim()) {
            showApiSettings.value = true
        }
    }
)

watch(
    apiKey,
    newApiKey => {
        const trimmedApiKey = newApiKey.trim()

        providerConfig.value = {
            ...providerConfig.value,
            apiKey: newApiKey
        }

        if (!trimmedApiKey) {
            LocalStorage.clearProviderApiKey(selectedProviderId.value)
            if (hideSettingsTimeout) {
                window.clearTimeout(hideSettingsTimeout)
                hideSettingsTimeout = undefined
            }
            showApiSettings.value = true
            return
        }

        LocalStorage.saveProviderApiKey(selectedProviderId.value, newApiKey)

        if (hideSettingsTimeout) {
            window.clearTimeout(hideSettingsTimeout)
        }

        hideSettingsTimeout = window.setTimeout(() => {
            showApiSettings.value = false
            hideSettingsTimeout = undefined
        }, 1500)
    },
    { flush: 'post' }
)

watch([selectedStyle, customPrompt], () => {
    if (result.value || error.value) {
        result.value = null
        error.value = null
    }
})

onBeforeUnmount(() => {
    if (hideSettingsTimeout) {
        window.clearTimeout(hideSettingsTimeout)
        hideSettingsTimeout = undefined
    }
})

const canGenerate = computed(
    () =>
        apiKey.value.trim() &&
        selectedImages.value.length > 0 &&
        (selectedStyle.value || customPrompt.value.trim()) &&
        !isLoading.value
)

const handleGenerate = async () => {
    if (!canGenerate.value) return

    isLoading.value = true
    error.value = null
    result.value = null

    try {
        const prompt = selectedStyle.value
            ? styleTemplates.find(t => t.id === selectedStyle.value)?.prompt || customPrompt.value
            : customPrompt.value

        const activeProvider: ProviderConfig = {
            ...providerConfig.value,
            apiKey: apiKey.value
        }

        const request: GenerateRequest = {
            prompt,
            images: selectedImages.value,
            provider: activeProvider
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

const handleReset = () => {
    selectedImages.value = []
    selectedStyle.value = ''
    customPrompt.value = ''
    result.value = null
    error.value = null
}
</script>
