<template>
    <div class="bg-white border-4 border-black rounded-lg p-4 shadow-lg space-y-4">
        <div>
            <h3 class="font-bold text-gray-800 flex items-center gap-2 mb-2">
                🔑 API 提供商配置
                <span v-if="isConfigComplete" class="text-xs bg-green-100 text-green-700 px-2 py-1 rounded-full">已配置</span>
                <span v-else class="text-xs bg-yellow-100 text-yellow-700 px-2 py-1 rounded-full">待配置</span>
            </h3>
        </div>

        <div>
            <label class="block text-sm font-semibold text-gray-700 mb-2">选择提供商</label>
            <div class="grid grid-cols-2 gap-2">
                <button
                    v-for="provider in providers"
                    :key="provider"
                    @click="selectProvider(provider)"
                    :class="[
                        'px-4 py-3 rounded-lg border-2 font-bold text-sm transition-all',
                        currentProvider === provider
                            ? 'bg-orange-400 border-black text-white shadow-md'
                            : 'bg-gray-100 border-gray-300 text-gray-700 hover:bg-gray-200'
                    ]"
                >
                    {{ providerInfoMap[provider].name }}
                </button>
            </div>
        </div>

        <div v-if="currentProviderInfo" class="bg-blue-50 border-2 border-blue-200 rounded-lg p-3">
            <p class="text-sm text-blue-800">
                <span class="font-semibold">ℹ️ 提示：</span>
                {{ currentProviderInfo.helpText }}
            </p>
            <a
                v-if="currentProviderInfo.docUrl"
                :href="currentProviderInfo.docUrl"
                target="_blank"
                class="text-xs text-blue-600 hover:underline mt-1 inline-block"
            >
                📖 查看文档
            </a>
        </div>

        <div>
            <label class="block text-sm font-semibold text-gray-700 mb-2">Base URL</label>
            <input
                v-model="localConfig.baseUrl"
                @input="handleConfigChange"
                type="text"
                :placeholder="currentProviderInfo?.defaultBaseUrl || '输入API基础URL...'"
                class="w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent text-sm"
            />
        </div>

        <div>
            <label class="block text-sm font-semibold text-gray-700 mb-2">API 密钥</label>
            <div class="flex gap-2">
                <input
                    v-model="localConfig.apiKey"
                    @input="handleConfigChange"
                    type="password"
                    placeholder="输入API密钥..."
                    class="flex-1 px-3 py-2 border-2 border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent text-sm"
                />
                <button
                    v-if="localConfig.apiKey"
                    @click="clearApiKey"
                    class="px-3 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors text-sm"
                    title="清除API密钥"
                >
                    🗑️
                </button>
            </div>
        </div>

        <div v-if="canFetchModels">
            <div class="flex items-center justify-between mb-2">
                <label class="block text-sm font-semibold text-gray-700">选择模型</label>
                <button
                    @click="handleRefreshModels"
                    :disabled="isLoadingModels"
                    :class="[
                        'px-3 py-1 rounded-lg text-xs font-bold transition-all',
                        isLoadingModels
                            ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                            : 'bg-blue-500 text-white hover:bg-blue-600'
                    ]"
                >
                    {{ isLoadingModels ? '加载中...' : '🔄 刷新' }}
                </button>
            </div>

            <div v-if="modelsError" class="bg-red-50 border-2 border-red-200 rounded-lg p-3 mb-2">
                <p class="text-sm text-red-800">❌ {{ modelsError }}</p>
            </div>

            <select
                v-model="localConfig.selectedModel"
                @change="handleConfigChange"
                :disabled="isLoadingModels || models.length === 0"
                class="w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent text-sm disabled:bg-gray-100 disabled:cursor-not-allowed"
            >
                <option value="">{{ isLoadingModels ? '加载模型中...' : models.length > 0 ? '选择一个模型...' : '无可用模型' }}</option>
                <option v-for="model in models" :key="model.id" :value="model.id">
                    {{ model.name || model.id }}
                </option>
            </select>
        </div>

        <div>
            <div class="flex items-center justify-between mb-2">
                <label class="block text-sm font-semibold text-gray-700">自定义模型名称</label>
                <span class="text-xs text-gray-500">(可选，覆盖上方选择)</span>
            </div>
            <input
                v-model="localConfig.customModel"
                @input="handleConfigChange"
                type="text"
                placeholder="例如：gpt-4-vision-preview"
                class="w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent text-sm"
            />
        </div>

        <div class="flex items-center justify-between pt-2 border-t-2 border-gray-200">
            <p class="text-xs text-gray-500">
                <span v-if="localConfig.apiKey">💾 配置已自动保存</span>
                <span v-else class="text-orange-600 font-semibold">⚠️ 请配置API密钥</span>
            </p>
            <div class="text-xs text-gray-600">
                有效模型: <span class="font-semibold">{{ effectiveModel || '未选择' }}</span>
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import type { Provider, ProviderConfig, Model } from '../types'
import { providers, providerInfoMap } from '../data/providers'
import { fetchModels } from '../services/api'

const props = defineProps<{
    modelValue: ProviderConfig
}>()

const emit = defineEmits<{
    'update:modelValue': [value: ProviderConfig]
    'modelsUpdated': [models: Model[]]
    'modelsError': [error: string]
}>()

const localConfig = ref<ProviderConfig>({ ...props.modelValue })
const currentProvider = computed(() => localConfig.value.provider)
const models = ref<Model[]>([])
const isLoadingModels = ref(false)
const modelsError = ref<string | null>(null)

const currentProviderInfo = computed(() => {
    return providerInfoMap[currentProvider.value]
})

const canFetchModels = computed(() => {
    return localConfig.value.baseUrl.trim() && localConfig.value.apiKey.trim()
})

const isConfigComplete = computed(() => {
    return (
        localConfig.value.baseUrl.trim() &&
        localConfig.value.apiKey.trim() &&
        (localConfig.value.selectedModel || localConfig.value.customModel.trim())
    )
})

const effectiveModel = computed(() => {
    return localConfig.value.customModel.trim() || localConfig.value.selectedModel
})

const selectProvider = (provider: Provider) => {
    localConfig.value.provider = provider
    const defaultBaseUrl = providerInfoMap[provider].defaultBaseUrl
    if (!localConfig.value.baseUrl || localConfig.value.baseUrl === providerInfoMap[currentProvider.value].defaultBaseUrl) {
        localConfig.value.baseUrl = defaultBaseUrl
    }
    handleConfigChange()
}

const handleConfigChange = () => {
    emit('update:modelValue', { ...localConfig.value })
}

const clearApiKey = () => {
    localConfig.value.apiKey = ''
    handleConfigChange()
}

const handleRefreshModels = async () => {
    if (!canFetchModels.value) return

    isLoadingModels.value = true
    modelsError.value = null

    try {
        const fetchedModels = await fetchModels(
            localConfig.value.provider,
            localConfig.value.baseUrl,
            localConfig.value.apiKey
        )
        models.value = fetchedModels
        emit('modelsUpdated', fetchedModels)
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : '获取模型列表失败'
        modelsError.value = errorMessage
        emit('modelsError', errorMessage)
    } finally {
        isLoadingModels.value = false
    }
}

watch(
    () => props.modelValue,
    (newValue) => {
        localConfig.value = { ...newValue }
    },
    { deep: true }
)

watch(
    [() => localConfig.value.provider, () => localConfig.value.baseUrl, () => localConfig.value.apiKey],
    ([newProvider, newBaseUrl, newApiKey], [oldProvider, oldBaseUrl, oldApiKey]) => {
        if (
            (newProvider !== oldProvider || newBaseUrl !== oldBaseUrl || newApiKey !== oldApiKey) &&
            canFetchModels.value
        ) {
            setTimeout(() => {
                handleRefreshModels()
            }, 500)
        }
    }
)

onMounted(() => {
    if (canFetchModels.value) {
        handleRefreshModels()
    }
})
</script>
