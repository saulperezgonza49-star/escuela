const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('api', {
  getSystemStatus:     () => ipcRenderer.invoke('get-system-status'),
  killProcess:         (pid) => ipcRenderer.invoke('kill-process', pid),
  cleanTempFiles:      () => ipcRenderer.invoke('clean-temp-files'),
  getAdvancedHardware: () => ipcRenderer.invoke('get-advanced-hardware'),
  getStartupApps:      () => ipcRenderer.invoke('get-startup-apps'),
  getGpuMotherboard:   () => ipcRenderer.invoke('get-gpu-motherboard'),
  flushRam:            () => ipcRenderer.invoke('flush-ram'),
  exportReport:        () => ipcRenderer.invoke('export-report'),
  getWindowsServices:  () => ipcRenderer.invoke('get-windows-services'),
  stopWindowsService:  (name) => ipcRenderer.invoke('stop-windows-service', name),
  setPowerPlan:        (plan) => ipcRenderer.invoke('set-power-plan', plan),
  getPowerPlan:        () => ipcRenderer.invoke('get-power-plan'),
  getAppInfo:          () => ipcRenderer.invoke('get-app-info'),
  relaunchAsAdmin:     () => ipcRenderer.invoke('relaunch-as-admin'),
  setTitleBarTheme:    (theme) => ipcRenderer.invoke('set-titlebar-theme', theme)
})
