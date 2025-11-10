// global.d.ts
declare global {
  interface Window {
    electron: {
      sendMessage: (message: string) => void
      // Add other Electron methods you want to use here
    }
  }
}

export {}
