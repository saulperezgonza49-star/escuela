<template>
  <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
    <!-- Batería -->
    <div class="card p-5">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2.5">
          <span class="grid place-items-center w-8 h-8 rounded-lg bg-surface-2 text-muted"><Icon name="battery" :size="16" /></span>
          <h3 class="text-[13px] font-semibold text-fg">Batería</h3>
        </div>
        <span v-if="battery.hasBattery" class="chip" :style="battery.isCharging ? { color: 'var(--warn)', borderColor: 'color-mix(in oklab, var(--warn) 35%, transparent)' } : {}">
          <Icon :name="battery.isCharging ? 'plug' : 'battery'" :size="12" />
          {{ battery.isCharging ? 'Conectada' : 'En batería' }}
        </span>
      </div>

      <div v-if="battery.hasBattery == null" class="mt-6 p-4 rounded-xl bg-surface-2 text-[12.5px] text-muted flex items-center gap-2">
        <Icon name="refresh" :size="14" class="animate-spin" /> Leyendo el estado de la batería…
      </div>

      <div v-else-if="battery.hasBattery === false" class="mt-6 p-4 rounded-xl bg-surface-2 text-[12.5px] text-muted">
        Este equipo no tiene batería (equipo de escritorio).
      </div>

      <div v-else class="mt-5 flex items-center gap-6">
        <GaugeRing :value="battery.percent" :size="120" :stroke="10" :color="batteryColor">
          <div>
            <div class="num text-[30px] font-semibold leading-none text-fg">{{ battery.percent }}<span class="text-[14px] text-muted">%</span></div>
            <div class="mt-1 text-[10px] uppercase tracking-[.14em] text-subtle">Carga</div>
          </div>
        </GaugeRing>
        <dl class="flex-1 space-y-3 text-[12px]">
          <div class="flex justify-between">
            <dt class="text-muted">Salud de la celda</dt>
            <dd class="num font-semibold" :style="{ color: healthColor }">{{ battery.health != null ? battery.health + '%' : '—' }}</dd>
          </div>
          <div class="bar" v-if="battery.health != null"><span :style="{ width: battery.health + '%', background: healthColor }" /></div>
          <div class="flex justify-between">
            <dt class="text-muted">Tiempo restante</dt>
            <dd class="num text-fg">{{ remaining }}</dd>
          </div>
        </dl>
      </div>
    </div>

    <!-- Red -->
    <div class="card p-5">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2.5">
          <span class="grid place-items-center w-8 h-8 rounded-lg bg-surface-2 text-muted"><Icon name="activity" :size="16" /></span>
          <h3 class="text-[13px] font-semibold text-fg">Tráfico de red</h3>
        </div>
        <span class="chip"><span class="w-1.5 h-1.5 rounded-full bg-accent animate-pulse" /> En vivo</span>
      </div>

      <div class="mt-5 grid grid-cols-2 gap-3">
        <div class="p-3.5 rounded-xl bg-surface-2">
          <p class="flex items-center gap-1.5 text-[11px] text-muted"><Icon name="down" :size="12" /> Descarga</p>
          <p class="mt-1 num text-[22px] font-semibold text-fg">{{ speed(network.rx_bytes).value }} <span class="text-[11px] text-muted">{{ speed(network.rx_bytes).unit }}</span></p>
        </div>
        <div class="p-3.5 rounded-xl bg-surface-2">
          <p class="flex items-center gap-1.5 text-[11px] text-muted"><Icon name="up" :size="12" /> Subida</p>
          <p class="mt-1 num text-[22px] font-semibold text-fg">{{ speed(network.tx_bytes).value }} <span class="text-[11px] text-muted">{{ speed(network.tx_bytes).unit }}</span></p>
        </div>
      </div>
      <div class="mt-4 relative">
        <Sparkline :points="rxHistory" :max="netMax" color="var(--accent)" :h="64" />
        <div class="absolute inset-0"><Sparkline :points="txHistory" :max="netMax" color="var(--warn)" :h="64" /></div>
      </div>
      <div class="mt-2 flex gap-4 text-[10.5px] text-subtle">
        <span class="flex items-center gap-1.5"><span class="w-2.5 h-0.5 rounded bg-accent" /> Descarga</span>
        <span class="flex items-center gap-1.5"><span class="w-2.5 h-0.5 rounded" style="background: var(--warn)" /> Subida</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import Icon from '../components/Icon.vue'
import GaugeRing from '../components/GaugeRing.vue'
import Sparkline from '../components/Sparkline.vue'

const props = defineProps({
  battery:   { type: Object, default: () => ({ percent: 0, isCharging: false, health: null }) },
  network:   { type: Object, default: () => ({ rx_sec: '0.00', tx_sec: '0.00' }) },
  rxHistory: { type: Array, default: () => [] },
  txHistory: { type: Array, default: () => [] }
})

// Escala común para que descarga y subida sean comparables
const netMax = computed(() => Math.max(50 * 1024, ...props.rxHistory.map(Number), ...props.txHistory.map(Number)) * 1.15)

// Bytes/s → KB/s o MB/s según el tamaño
function speed(bytes) {
  const b = Number(bytes) || 0
  if (b >= 1024 * 1024) return { value: (b / 1024 / 1024).toFixed(2), unit: 'MB/s' }
  return { value: (b / 1024).toFixed(b < 10 * 1024 ? 1 : 0), unit: 'KB/s' }
}

const batteryColor = computed(() => props.battery.percent <= 15 ? 'var(--bad)' : props.battery.percent <= 30 ? 'var(--warn)' : 'var(--ok)')
const healthColor = computed(() => {
  const h = props.battery.health
  return h == null ? 'var(--muted)' : h < 60 ? 'var(--bad)' : h < 80 ? 'var(--warn)' : 'var(--ok)'
})
const remaining = computed(() => {
  const m = Number(props.battery.timeRemaining)
  if (props.battery.isCharging || !m || m < 0) return '—'
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`
})
</script>
