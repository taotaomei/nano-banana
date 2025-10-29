import { DEFAULT_PROVIDER_ID, PROVIDER_DEFAULTS, createDefaultProviderConfig, isProviderId } from '../data/providers'
import type { ProviderConfig, ProviderConfigMap, ProviderId } from '../types'

export class LocalStorage {
    private static readonly LEGACY_API_KEY = 'nano-banana-api-key'
    private static readonly PROVIDER_CONFIGS_KEY = 'nano-banana-provider-configs'
    private static readonly SELECTED_PROVIDER_KEY = 'nano-banana-selected-provider'
    private static readonly LAST_SELECTED_MODEL_KEY = 'nano-banana-last-model'

    static getProviderConfigs(): ProviderConfigMap {
        const defaultConfigs = this.createDefaultConfigs()
        let configs: ProviderConfigMap = { ...defaultConfigs }
        let shouldPersist = false

        try {
            const raw = localStorage.getItem(this.PROVIDER_CONFIGS_KEY)
            if (raw) {
                const parsed = JSON.parse(raw) as Partial<Record<string, ProviderConfig>>

                for (const key of Object.keys(parsed)) {
                    if (!isProviderId(key)) continue

                    const storedConfig = parsed[key]
                    configs[key] = this.composeProviderConfig(key, defaultConfigs[key], storedConfig ?? {})
                }
            } else {
                shouldPersist = true
            }
        } catch (error) {
            console.warn('Unable to load provider configs from localStorage:', error)
            shouldPersist = true
        }

        const legacyApiKey = this.safeGetItem(this.LEGACY_API_KEY)
        if (legacyApiKey && legacyApiKey.trim()) {
            configs.openrouter = this.composeProviderConfig('openrouter', configs.openrouter, { apiKey: legacyApiKey })
            shouldPersist = true
            this.safeRemoveItem(this.LEGACY_API_KEY)

            const storedSelected = this.safeGetItem(this.SELECTED_PROVIDER_KEY)
            if (!storedSelected || !isProviderId(storedSelected)) {
                this.setSelectedProviderId(DEFAULT_PROVIDER_ID)
            }
        }

        if (shouldPersist) {
            this.persistProviderConfigs(configs)
        }

        return this.cloneConfigs(configs)
    }

    static getProviderConfig(providerId: ProviderId): ProviderConfig {
        const configs = this.getProviderConfigs()
        const config = configs[providerId] ?? createDefaultProviderConfig(providerId)

        return { ...config }
    }

    static saveProviderConfig(config: ProviderConfig): ProviderConfig {
        return this.updateProviderConfig(config.id, config)
    }

    static updateProviderConfig(providerId: ProviderId, patch: Partial<ProviderConfig>): ProviderConfig {
        const configs = this.getProviderConfigs()
        const existing = configs[providerId] ?? createDefaultProviderConfig(providerId)
        const updated = this.composeProviderConfig(providerId, existing, patch)
        const nextConfigs: ProviderConfigMap = {
            ...configs,
            [providerId]: updated
        }

        this.persistProviderConfigs(nextConfigs)

        return { ...updated }
    }

    static saveProviderApiKey(providerId: ProviderId, apiKey: string): ProviderConfig {
        return this.updateProviderConfig(providerId, { apiKey })
    }

    static clearProviderApiKey(providerId: ProviderId): ProviderConfig {
        return this.updateProviderConfig(providerId, { apiKey: '' })
    }

    static resetProviderConfig(providerId: ProviderId): ProviderConfig {
        const configs = this.getProviderConfigs()
        const defaults = createDefaultProviderConfig(providerId)
        const nextConfigs: ProviderConfigMap = {
            ...configs,
            [providerId]: defaults
        }

        this.persistProviderConfigs(nextConfigs)

        return { ...defaults }
    }

    static getSelectedProviderId(): ProviderId {
        const stored = this.safeGetItem(this.SELECTED_PROVIDER_KEY)
        if (stored && isProviderId(stored)) {
            return stored
        }

        const configs = this.getProviderConfigs()
        const firstWithKey = (Object.values(configs) as ProviderConfig[]).find(cfg => cfg.apiKey && cfg.apiKey.trim())
        const fallback = firstWithKey?.id ?? DEFAULT_PROVIDER_ID

        this.setSelectedProviderId(fallback)

        return fallback
    }

    static setSelectedProviderId(providerId: ProviderId): void {
        this.safeSetItem(this.SELECTED_PROVIDER_KEY, providerId)
    }

    static getLastSelectedModel(): string {
        return this.safeGetItem(this.LAST_SELECTED_MODEL_KEY) ?? ''
    }

    static setLastSelectedModel(model: string): void {
        this.safeSetItem(this.LAST_SELECTED_MODEL_KEY, model)
    }

    static clearLastSelectedModel(): void {
        this.safeRemoveItem(this.LAST_SELECTED_MODEL_KEY)
    }

    static saveApiKey(apiKey: string): void {
        this.saveProviderApiKey('openrouter', apiKey)
    }

    static getApiKey(): string {
        return this.getProviderConfig('openrouter').apiKey
    }

    static clearApiKey(): void {
        this.clearProviderApiKey('openrouter')
    }

    private static composeProviderConfig(providerId: ProviderId, existing: ProviderConfig, patch: Partial<ProviderConfig>): ProviderConfig {
        const defaults = createDefaultProviderConfig(providerId)
        const metadata = PROVIDER_DEFAULTS[providerId]
        const supportsCustomModels = Boolean(metadata.supportsCustomModels)

        const name = typeof patch.name === 'string' && patch.name.trim() ? patch.name : existing.name || defaults.name
        const baseUrl = typeof patch.baseUrl === 'string' && patch.baseUrl.trim() ? patch.baseUrl : existing.baseUrl || defaults.baseUrl
        const apiKey = typeof patch.apiKey === 'string' ? patch.apiKey : existing.apiKey
        const selectedModel = typeof patch.selectedModel === 'string' && patch.selectedModel.trim() ? patch.selectedModel : existing.selectedModel || defaults.selectedModel

        let customModel: string | undefined
        if (supportsCustomModels) {
            if (patch.customModel !== undefined) {
                customModel = typeof patch.customModel === 'string' ? patch.customModel : existing.customModel ?? defaults.customModel ?? ''
            } else {
                customModel = existing.customModel ?? defaults.customModel ?? ''
            }
        }

        const config: ProviderConfig = {
            id: providerId,
            name,
            baseUrl,
            apiKey,
            selectedModel
        }

        if (supportsCustomModels) {
            config.customModel = customModel ?? ''
        }

        return config
    }

    private static createDefaultConfigs(): ProviderConfigMap {
        const map = {} as ProviderConfigMap

        for (const id of Object.keys(PROVIDER_DEFAULTS) as ProviderId[]) {
            map[id] = createDefaultProviderConfig(id)
        }

        return map
    }

    private static persistProviderConfigs(configs: ProviderConfigMap): void {
        try {
            localStorage.setItem(this.PROVIDER_CONFIGS_KEY, JSON.stringify(configs))
        } catch (error) {
            console.warn('Unable to persist provider configs to localStorage:', error)
        }
    }

    private static safeGetItem(key: string): string | null {
        try {
            return localStorage.getItem(key)
        } catch (error) {
            console.warn(`Unable to read ${key} from localStorage:`, error)
            return null
        }
    }

    private static safeSetItem(key: string, value: string): void {
        try {
            localStorage.setItem(key, value)
        } catch (error) {
            console.warn(`Unable to write ${key} to localStorage:`, error)
        }
    }

    private static safeRemoveItem(key: string): void {
        try {
            localStorage.removeItem(key)
        } catch (error) {
            console.warn(`Unable to remove ${key} from localStorage:`, error)
        }
    }

    private static cloneConfigs(configs: ProviderConfigMap): ProviderConfigMap {
        const cloned = {} as ProviderConfigMap

        for (const id of Object.keys(configs) as ProviderId[]) {
            cloned[id] = { ...configs[id] }
        }

        return cloned
    }
}
