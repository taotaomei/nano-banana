import type { Provider, ProviderConfig } from '../types'

export class LocalStorage {
    private static readonly API_KEY = 'nano-banana-api-key'
    private static readonly SELECTED_PROVIDER = 'nano-banana-selected-provider'
    private static readonly PROVIDER_CONFIG_PREFIX = 'nano-banana-provider-'

    static saveApiKey(apiKey: string): void {
        try {
            localStorage.setItem(this.API_KEY, apiKey)
        } catch (error) {
            console.warn('无法保存API密钥到本地存储:', error)
        }
    }

    static getApiKey(): string {
        try {
            return localStorage.getItem(this.API_KEY) || ''
        } catch (error) {
            console.warn('无法从本地存储读取API密钥:', error)
            return ''
        }
    }

    static clearApiKey(): void {
        try {
            localStorage.removeItem(this.API_KEY)
        } catch (error) {
            console.warn('无法清除本地存储的API密钥:', error)
        }
    }

    static saveSelectedProvider(provider: Provider): void {
        try {
            localStorage.setItem(this.SELECTED_PROVIDER, provider)
        } catch (error) {
            console.warn('无法保存选中的提供商到本地存储:', error)
        }
    }

    static getSelectedProvider(): Provider | null {
        try {
            return localStorage.getItem(this.SELECTED_PROVIDER) as Provider | null
        } catch (error) {
            console.warn('无法从本地存储读取选中的提供商:', error)
            return null
        }
    }

    static saveProviderConfig(provider: Provider, config: ProviderConfig): void {
        try {
            localStorage.setItem(
                `${this.PROVIDER_CONFIG_PREFIX}${provider}`,
                JSON.stringify(config)
            )
        } catch (error) {
            console.warn(`无法保存提供商 ${provider} 的配置到本地存储:`, error)
        }
    }

    static getProviderConfig(provider: Provider): ProviderConfig | null {
        try {
            const config = localStorage.getItem(`${this.PROVIDER_CONFIG_PREFIX}${provider}`)
            return config ? JSON.parse(config) : null
        } catch (error) {
            console.warn(`无法从本地存储读取提供商 ${provider} 的配置:`, error)
            return null
        }
    }

    static clearProviderConfig(provider: Provider): void {
        try {
            localStorage.removeItem(`${this.PROVIDER_CONFIG_PREFIX}${provider}`)
        } catch (error) {
            console.warn(`无法清除提供商 ${provider} 的配置:`, error)
        }
    }

    static clearAllProviderConfigs(): void {
        try {
            const keys = Object.keys(localStorage)
            keys.forEach(key => {
                if (key.startsWith(this.PROVIDER_CONFIG_PREFIX)) {
                    localStorage.removeItem(key)
                }
            })
        } catch (error) {
            console.warn('无法清除所有提供商配置:', error)
        }
    }
}
