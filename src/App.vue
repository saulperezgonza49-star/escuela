<template>
  <div class="h-full flex bg-bg text-fg">
    <!-- Barra lateral -->
    <aside class="w-60 shrink-0 flex flex-col border-r border-line bg-surface/60">
      <div class="drag h-12 flex items-center gap-2.5 px-5">
        <Logo :size="24" />
        <span class="text-[15px] font-semibold tracking-tight">SENTI<span class="text-accent-text">Byte</span></span>
      </div>

      <nav class="flex-1 px-3 pt-4 space-y-0.5">
        <p class="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[.14em] text-subtle">Monitor</p>
        <button v-for="item in nav.slice(0, 3)" :key="item.id" :data-tab="item.id" class="nav-item" :class="{ active: currentTab === item.id }" @click="openTab(item.id)">
          <Icon :name="item.icon" :size="16" /> <span>{{ item.label }}</span>
        </button>
        <p class="px-3 pt-5 pb-2 text-[10px] font-semibold uppercase tracking-[.14em] text-subtle">Optimizar</p>
        <button v-for="item in nav.slice(3)" :key="item.id" :data-tab="item.id" class="nav-item" :class="{ active: currentTab === item.id }" @click="openTab(item.id)">
          <Icon :name="item.icon" :size="16" /> <span>{{ item.label }}</span>
        </button>
      </nav>

      <div class="p-4 space-y-3 border-t border-line">
        <div class="flex items-center justify-between">
          <span class="text-[11px] text-muted">Acento</span>
          <div class="flex gap-1.5">
            <button v-for="a in accents" :key="a.id" :title="a.id" @click="accent = a.id"
              class="w-4 h-4 rounded-full cursor-pointer transition-transform hover:scale-110"
              :style="{ background: a.color, boxShadow: accent === a.id ? `0 0 0 2px var(--surface), 0 0 0 3.5px ${a.color}` : 'none' }" />
          </div>
        </div>
        <button class="btn w-full justify-center" @click="isDark = !isDark">
          <Icon :name="isDark ? 'sun' : 'moon'" :size="14" /> {{ isDark ? 'Modo claro' : 'Modo oscuro' }}
        </button>
        <div v-if="appInfo.isAdmin" class="flex items-center gap-2 px-2.5 py-2 rounded-lg text-[11.5px] font-semibold"
          style="color: var(--ok); background: color-mix(in oklab, var(--ok) 10%, transparent)">
          <Icon name="shield" :size="14" /> Modo administrador
        </div>
        <button v-else-if="appInfo.isAdmin === false" class="btn w-full justify-center" @click="requestAdmin()"
          title="Necesario para ver la temperatura, detener servicios y liberar más memoria">
          <Icon name="shield" :size="14" /> Ejecutar como admin
        </button>
        <div class="flex items-center gap-2 px-1 text-[11px] text-muted min-w-0">
          <span class="relative flex w-2 h-2 shrink-0">
            <span class="absolute inline-flex h-full w-full rounded-full opacity-60 animate-ping" style="background: var(--ok)" />
            <span class="relative inline-flex w-2 h-2 rounded-full" style="background: var(--ok)" />
          </span>
          <span class="truncate" :title="deviceName">{{ deviceName }}</span>
        </div>
      </div>
    </aside>

    <!-- Contenido -->
    <div class="flex-1 min-w-0 flex flex-col">
      <header class="drag h-12 shrink-0 flex items-center gap-3 pl-8 pr-40 border-b border-line">
        <h1 class="text-[13px] font-semibold">{{ currentNav.label }}</h1>
        <span class="text-[12px] text-subtle truncate">{{ currentNav.desc }}</span>
      </header>

      <main class="flex-1 overflow-y-auto px-8 py-6">
        <div v-if="parseFloat(metrics.cpuTemp) > 85" class="mb-5 card p-4 flex items-center gap-3" style="border-color: color-mix(in oklab, var(--bad) 40%, var(--line))">
          <span style="color: var(--bad)"><Icon name="thermo" :size="18" /></span>
          <p class="text-[12.5px]"><strong style="color: var(--bad)">Temperatura crítica:</strong> la CPU supera los 85 °C (<span class="num">{{ metrics.cpuTemp }} °C</span>). Verifica la ventilación.</p>
        </div>

        <Transition name="view" mode="out-in">
          <Dashboard v-if="currentTab === 'dashboard'" :metrics="metrics" :cpu-history="cpuHistory" :ram-history="ramHistory"
            :flushing="flushing" :exporting="exporting" @flush-ram="handleFlushRam" @export-report="handleExportReport"
            @request-admin="requestAdmin('Windows solo permite leer la temperatura con permisos de administrador.')" />
          <Processes v-else-if="currentTab === 'processes'" :processes-list="metrics.processesList" @kill-process="killProcess" />
          <Hardware v-else-if="currentTab === 'hardware'" :battery="advancedHardware.battery" :network="advancedHardware.network"
            :rx-history="rxHistory" :tx-history="txHistory" />
          <Optimizer v-else-if="currentTab === 'optimizer'" :cleaning="cleaning" :clean-result="cleanResult" @run-cleaner="runCleaner" />
          <Tools v-else-if="currentTab === 'tools'" :hardware-specs="hardwareSpecs" :startup-apps="startupApps"
            :loading-startup="loadingStartup" :changing-plan="changingPlan" :power-plan="powerPlan" @set-power-plan="changePowerPlan" />
          <Services v-else-if="currentTab === 'services'" :windows-services="windowsServices" :loading="loadingServices"
            :is-admin="appInfo.isAdmin" @stop-service="stopService" @refresh="fetchServices"
            @request-admin="requestAdmin('Detener servicios de Windows requiere permisos de administrador.')" />
        </Transition>
      </main>
    </div>

    <ToastHost />
    <ConfirmDialog />
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import Icon from './components/Icon.vue'
import Logo from './components/Logo.vue'
import ToastHost from './components/ToastHost.vue'
import ConfirmDialog from './components/ConfirmDialog.vue'
import Dashboard from './views/Dashboard.vue'
import Processes from './views/Processes.vue'
import Hardware from './views/Hardware.vue'
import Optimizer from './views/Optimizer.vue'
import Tools from './views/Tools.vue'
import Services from './views/Services.vue'
import { toast, confirmAction } from './composables/ui.js'

const api = window.api || {}

// ── Navegación ───────────────────────────────────────────────────────
const nav = [
  { id: 'dashboard', label: 'Estado general',    icon: 'dashboard', desc: 'Resumen de salud del equipo en tiempo real' },
  { id: 'processes', label: 'Procesos',          icon: 'activity',  desc: 'Aplicaciones que más recursos consumen' },
  { id: 'hardware',  label: 'Batería y red',     icon: 'battery',   desc: 'Estado de la batería y tráfico de red' },
  { id: 'optimizer', label: 'Limpiador',         icon: 'sparkles',  desc: 'Libera espacio eliminando archivos temporales' },
  { id: 'tools',     label: 'Herramientas',      icon: 'wrench',    desc: 'Hardware, plan de energía y programas de inicio' },
  { id: 'services',  label: 'Servicios',         icon: 'layers',    desc: 'Servicios de Windows en segundo plano' }
]
const currentTab = ref('dashboard')
const currentNav = computed(() => nav.find(n => n.id === currentTab.value))

function openTab(id) {
  currentTab.value = id
  if (id === 'hardware') fetchAdvancedHardware()
  if (id === 'tools') { fetchAdvancedTools(); fetchPowerPlan() }
  if (id === 'services' && !windowsServices.value.length) fetchServices()
}

// ── Tema y acento (se recuerdan entre sesiones) ──────────────────────
const accents = [
  { id: 'cyan', color: '#06b6d4' }, { id: 'emerald', color: '#10b981' },
  { id: 'indigo', color: '#6366f1' }, { id: 'violet', color: '#8b5cf6' }
]
const stored = (k, d) => { try { return localStorage.getItem(k) ?? d } catch { return d } }
const isDark = ref(stored('sb-theme', 'dark') === 'dark')
const accent = ref(stored('sb-accent', 'cyan'))

watch([isDark, accent], () => {
  const root = document.documentElement
  root.classList.toggle('dark', isDark.value)
  root.dataset.accent = accent.value
  try {
    localStorage.setItem('sb-theme', isDark.value ? 'dark' : 'light')
    localStorage.setItem('sb-accent', accent.value)
  } catch { /* almacenamiento no disponible */ }
  api.setTitleBarTheme?.(isDark.value ? 'dark' : 'light')
}, { immediate: true })

// ── Métricas ─────────────────────────────────────────────────────────
const metrics = ref({ ready: false, healthScore: 100, manufacturer: '', model: '', cpuUsage: 0, cpuTemp: '--', ramPercent: 0, ramUsed: 0, ramTotal: 0, disks: [], topProcess: null, processesList: [] })
const advancedHardware = ref({ battery: { hasBattery: null, percent: 0, isCharging: false, health: null }, network: { rx_sec: '0.00', tx_sec: '0.00' } })
const cpuHistory = ref([]), ramHistory = ref([]), rxHistory = ref([]), txHistory = ref([])
const HISTORY = 30
const push = (arr, v) => { arr.value = [...arr.value, Number(v) || 0].slice(-HISTORY) }

// Evita "HP HP ProBook" cuando el modelo ya incluye el fabricante
const deviceName = computed(() => {
  const { manufacturer = '', model = '' } = metrics.value
  if (!manufacturer && !model) return 'Monitoreo activo'
  return model.toLowerCase().startsWith(manufacturer.toLowerCase()) ? model : `${manufacturer} ${model}`.trim()
})

let timer = null
let running = false
let stopped = false

// Una sola cadena de sondeo: cada ejecución cancela el temporizador pendiente
// antes de programar el siguiente, así las llamadas manuales no la duplican.
async function fetchMetrics() {
  if (running) return
  running = true
  try {
    if (api.getSystemStatus) {
      metrics.value = await api.getSystemStatus()
      push(cpuHistory, metrics.value.cpuUsage)
      push(ramHistory, metrics.value.ramPercent)
    }
    if (currentTab.value === 'hardware') await fetchAdvancedHardware()
  } catch (e) {
    console.error('Error obteniendo métricas:', e)
  } finally {
    running = false
    if (timer) clearTimeout(timer)
    if (!stopped) timer = setTimeout(fetchMetrics, 2000)
  }
}

async function fetchAdvancedHardware() {
  if (!api.getAdvancedHardware) return
  try {
    advancedHardware.value = await api.getAdvancedHardware()
    push(rxHistory, advancedHardware.value.network.rx_bytes)
    push(txHistory, advancedHardware.value.network.tx_bytes)
  } catch (e) {
    console.error('Error obteniendo hardware avanzado:', e)
  }
}

// ── Herramientas ─────────────────────────────────────────────────────
const hardwareSpecs = ref({ gpu: 'Cargando…', vram: '—', motherboard: 'Cargando…', biosVersion: '—' })
const startupApps = ref([])
const loadingStartup = ref(false)
const changingPlan = ref(false)

async function fetchAdvancedTools() {
  if (api.getGpuMotherboard) {
    api.getGpuMotherboard().then(r => { hardwareSpecs.value = r }).catch(() => {})
  }
  if (api.getStartupApps && !loadingStartup.value) {
    loadingStartup.value = true
    try { startupApps.value = await api.getStartupApps() } finally { loadingStartup.value = false }
  }
}

const powerPlan = ref({ active: null, available: [] })

async function fetchPowerPlan() {
  if (api.getPowerPlan) powerPlan.value = await api.getPowerPlan()
}

async function changePowerPlan(planKey) {
  if (!api.setPowerPlan || powerPlan.value.active === planKey) return
  changingPlan.value = true
  try {
    const res = await api.setPowerPlan(planKey)
    toast(res.message, res.success ? 'success' : 'error')
  } catch (e) {
    toast(`Error inesperado: ${e.message}`, 'error')
  } finally {
    changingPlan.value = false
    fetchPowerPlan()
  }
}

// ── Permisos de administrador ────────────────────────────────────────
const appInfo = ref({ isAdmin: null })

async function requestAdmin(reason = 'Con permisos de administrador podrás ver la temperatura, detener servicios y liberar la memoria de los procesos del sistema.') {
  if (!api.relaunchAsAdmin) return
  const ok = await confirmAction({
    title: '¿Reiniciar como administrador?',
    message: `${reason} SENTIByte se cerrará y volverá a abrirse; Windows te pedirá confirmación.`,
    confirmLabel: 'Reiniciar como admin'
  })
  if (!ok) return
  const res = await api.relaunchAsAdmin()
  if (!res.success) toast(res.message, 'warn')
}

// ── Servicios ────────────────────────────────────────────────────────
const windowsServices = ref([])
const loadingServices = ref(false)

async function fetchServices() {
  if (!api.getWindowsServices || loadingServices.value) return
  loadingServices.value = true
  try { windowsServices.value = await api.getWindowsServices() } finally { loadingServices.value = false }
}

async function stopService(svc) {
  if (appInfo.value.isAdmin === false) {
    return requestAdmin('Detener servicios de Windows requiere permisos de administrador.')
  }
  const ok = await confirmAction({
    title: '¿Detener servicio?',
    message: `Se detendrá "${svc.DisplayName || svc.Name}". Algunas funciones de Windows podrían dejar de funcionar hasta reiniciar el equipo.`,
    confirmLabel: 'Detener', danger: true
  })
  if (!ok) return
  const res = await api.stopWindowsService(svc.Name)
  toast(res.message, res.success ? 'success' : 'error')
  fetchServices()
}

// ── Acciones ─────────────────────────────────────────────────────────
const flushing = ref(false)
const exporting = ref(false)
const cleaning = ref(false)
const cleanResult = ref(null)

async function handleFlushRam() {
  if (!api.flushRam) return
  flushing.value = true
  try {
    const res = await api.flushRam()
    toast(res.message, res.success ? 'success' : 'error')
  } finally {
    flushing.value = false
  }
}

async function handleExportReport() {
  if (!api.exportReport) return
  exporting.value = true
  try {
    // El proceso principal reúne los datos, genera el PDF y lo abre
    const res = await api.exportReport()
    if (res.success) toast(`Informe guardado en:\n${res.path}`, 'success', 6000)
    else if (res.message !== 'Exportación cancelada.') toast(res.message, 'error')
  } catch (e) {
    toast(`Error inesperado: ${e.message}`, 'error')
  } finally {
    exporting.value = false
  }
}

async function killProcess(proc) {
  if (!api.killProcess) return
  const ok = await confirmAction({
    title: '¿Finalizar proceso?',
    message: `Se cerrará "${proc.name}" (PID ${proc.pid}). Cualquier trabajo sin guardar en esa aplicación se perderá.`,
    confirmLabel: 'Finalizar', danger: true
  })
  if (!ok) return
  try {
    const res = await api.killProcess(proc.pid)
    toast(res.message, res.success ? 'success' : 'error')
  } catch (e) {
    toast(`Error inesperado: ${e.message}`, 'error')
  }
  fetchMetrics()
}

async function runCleaner() {
  if (!api.cleanTempFiles) return
  cleaning.value = true
  try {
    cleanResult.value = await api.cleanTempFiles()
  } catch (e) {
    cleanResult.value = { success: false, message: `Error inesperado: ${e.message}` }
  } finally {
    cleaning.value = false
  }
  fetchMetrics()
}

onMounted(() => {
  fetchMetrics()
  api.getAppInfo?.().then(info => { appInfo.value = info }).catch(() => {})
})
onUnmounted(() => {
  stopped = true
  if (timer) clearTimeout(timer)
})
</script>

<style scoped>
.nav-item {
  width: 100%;
  display: flex; align-items: center; gap: 12px;
  padding: 8px 12px;
  border-radius: 10px;
  font-size: 12.5px; font-weight: 500;
  color: var(--muted);
  cursor: pointer;
  transition: background-color .15s, color .15s;
  position: relative;
}
.nav-item:hover { background: var(--surface-2); color: var(--fg); }
.nav-item.active {
  color: var(--accent-text);
  background: color-mix(in oklab, var(--accent) 11%, transparent);
  font-weight: 600;
}
.nav-item.active::before {
  content: ''; position: absolute; left: -12px; top: 8px; bottom: 8px; width: 3px;
  border-radius: 0 3px 3px 0; background: var(--accent);
}
</style>
