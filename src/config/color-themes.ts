export const colorThemes = ['default', 'indo', 'airmark'] as const

export type ColorTheme = (typeof colorThemes)[number]
