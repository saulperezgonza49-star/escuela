<template>
  <div class="space-y-5">
    <!-- Salud general -->
    <section class="card p-6 flex items-center gap-7 relative overflow-hidden">
      <div class="absolute -right-24 -top-24 w-72 h-72 rounded-full pointer-events-none"
        :style="{ background: `radial-gradient(closest-side, color-mix(in oklab, ${scoreColor} 16%, transparent), transparent)` }" />
      <GaugeRing :value="metrics.healthScore" :size="132" :stroke="11" :color="scoreColor">
        <div>
          <div class="num text-[38px] font-semibold leading-none text-fg">{{ metrics.healthScore }}</div>
          <div class="mt-1 text-[10px] uppercase tracking-[.14em] text-subtle">Salud</div>
        </div>
      </GaugeRing>

      <div class="flex-1 min-w-0 relative">
        <span class="chip" :style="{ color: scoreColor, borderColor: `color-mix(in oklab, ${scoreColor} 35%, transparent)` }">
          <span class="w-1.5 h-1.5 rounded-full" :style="{ background: scoreColor }" />
          {{ scoreLabel }}
        </span>
        <h2 class="mt-3 text-[22px] font-semibold tracking-tight text-fg">
          {{ metrics.healthScore >= 80 ? 'Tu PC está en buena forma' : 'Tu PC necesita atención' }}
        </h2>
        <p class="mt-1 text-[13px] text-muted max-w-md">
          {{ metrics.healthScore >= 80
            ? 'CPU, memoria y almacenamiento dentro de parámetros normales.'
            : 'Se detectó alto consumo o poco espacio libre. Revisa el diagnóstico.' }}
        </p>
        <div class="mt-4 flex flex-wrap items-center gap-2">
          <button class="btn" :disabled="flushing" @click="$emit('flush-ram')">
            <Icon name="zap" :size="14" /> {{ flushing ? 'Optimizando…' : 'Liberar RAM' }}
          </button>
          <button class="btn" :disabled="exporting" @click="$emit('export-report')">
            <Icon name="file" :size="14" /> {{ exporting ? 'Generando informe…' : 'Informe PDF' }}
          </button>
        </div>
      </div>

      <div v-if="metrics.topProcess" class="hidden lg:block w-56 shrink-0 relative p-4 rounded-xl bg-surface-2">
        <p class="text-[10.5px] uppercase tracking-[.12em] text-subtle">Mayor consumo</p>
        <p class="mt-2 num text-[13px] font-semibold text-fg truncate">{{ metrics.topProcess.name }}</p>
        <p class="mt-0.5 text-[11.5px] text-muted">PID <span class="num">{{ metrics.topProcess.pid }}</span> · <span class="num">{{ metrics.topProcess.cpu }}%</span> CPU</p>
      </div>
    </section>

    <!-- CPU y RAM -->
    <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
      <MetricCard title="Procesador" icon="cpu" :value="metrics.cpuUsage" :history="cpuHistory">
        <template #chips>
          <button v-if="metrics.cpuTempStatus === 'needs-admin'" class="chip no-drag cursor-pointer hover:text-fg transition-colors"
            title="Windows solo permite leer la temperatura con permisos de administrador" @click="$emit('request-admin')">
            <Icon name="thermo" :size="12" /> Requiere admin
          </button>
          <span v-else class="chip" :style="tempStyle"><Icon name="thermo" :size="12" /><span class="num">{{ tempLabel }}</span></span>
        </template>
        <template #details>
          <p class="text-[11.5px] text-muted">Carga actual del procesador en todos los núcleos.</p>
        </template>
      </MetricCard>

      <MetricCard title="Memoria RAM" icon="memory" :value="metrics.ramPercent" :history="ramHistory" :warn-at="80" :bad-at="90">
        <template #chips>
          <span class="chip num">{{ metrics.ramUsed }} / {{ metrics.ramTotal }} GB</span>
        </template>
        <template #details>
          <p class="text-[11.5px] text-muted">
            <span class="num text-fg">{{ freeRam }} GB</span> disponibles para aplicaciones.
          </p>
        </template>
      </MetricCard>
    </div>

    <!-- Almacenamiento y diagnóstico -->
    <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
      <StorageCard :disks="metrics.disks" />
      <Recommendations :cpu-usage="metrics.cpuUsage" :ram-percent="metrics.ramPercent" :cpu-temp="metrics.cpuTemp"
        :disks="metrics.disks" :top-process="metrics.topProcess" />
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import Icon from '../components/Icon.vue'
import GaugeRing from '../components/GaugeRing.vue'
import MetricCard from '../components/MetricCard.vue'
import StorageCard from '../components/StorageCard.vue'
import Recommendations from '../components/Recommendations.vue'

const props = defineProps({
  metrics:    { type: Object, required: true },
  cpuHistory: { type: Array, default: () => [] },
  ramHistory: { type: Array, default: () => [] },
  flushing:   { type: Boolean, default: false },
  exporting:  { type: Boolean, default: false }
})
defineEmits(['flush-ram', 'export-report', 'request-admin'])

const scoreColor = computed(() => {
  const s = props.metrics.healthScore
  return s >= 80 ? 'var(--ok)' : s >= 60 ? 'var(--warn)' : 'var(--bad)'
})
const scoreLabel = computed(() => {
  if (props.metrics.ready === false) return 'Analizando el sistema…'
  const s = props.metrics.healthScore
  return s >= 80 ? 'Estado óptimo' : s >= 60 ? 'Requiere atención' : 'Estado crítico'
})
const tempLabel = computed(() => {
  const t = parseFloat(props.metrics.cpuTemp)
  if (t > 0) return `${t.toFixed(0)} °C`
  return props.metrics.cpuTempStatus === 'unavailable' ? 'Sin sensor' : '—'
})
const tempStyle = computed(() => {
  const t = parseFloat(props.metrics.cpuTemp)
  const v = t > 85 ? '--bad' : t > 70 ? '--warn' : null
  return v ? { color: `var(${v})`, borderColor: `color-mix(in oklab, var(${v}) 35%, transparent)` } : {}
})
const freeRam = computed(() => Math.max(0, (Number(props.metrics.ramTotal) - Number(props.metrics.ramUsed))).toFixed(1))
</script>
