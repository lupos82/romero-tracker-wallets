/// <reference types="vite/client" />

interface Window {
  RTWAccount?: {
    start(): Promise<boolean>
    readonly mode: string
    getItem(key: string): string | null
    setItem(key: string, value: string): void
    clear(): void
  }
}
