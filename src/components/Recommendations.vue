<template>
  <div class="card p-5">
    <div class="flex items-center gap-2.5 mb-4">
      <span class="grid place-items-center w-8 h-8 rounded-lg bg-surface-2 text-muted"><Icon name="sparkles" :size="16" /></span>
      <h3 class="text-[13px] font-semibold text-fg">Diagnóstico</h3>
    </div>

    <div v-if="tips.length === 0" class="flex items-center gap-3 p-3.5 rounded-xl" style="background: color-mix(in oklab, var(--ok) 9%, transparent)">
      <span class="grid place-items-center w-7 h-7 rounded-full shrink-0" style="background: color-mix(in oklab, var(--ok) 18%, transparent); color: var(--ok)">
        <Icon name="check" :size="14" :stroke="2.4" />
      </span>
      <p class="text-[12.5px] text-fg leading-snug">Todo en orden. Tu equipo funciona dentro de parámetros normales.</p>
    </div>

    <ul v-else class="space-y-2.5">
      <li v-for="(tip, i) in tips" :key="i" class="flex items-start gap-3 p-3 rounded-xl"
        :style="{ background: `color-mix(in oklab, var(${tip.level === 'bad' ? '--bad' : '--warn'}) 8%, transparent)` }">
        <span class="mt-0.5 shrink-0" :style="{ color: `var(${tip.level === 'bad' ? '--bad' : '--warn'})` }"><Icon name="alert" :size="15" /></span>
        <p class="text-[12.5px] text-fg leading-snug">{{ tip.text }}</p>
      </li>
    </ul>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import Icon from './Icon.vue'

const props = defineProps({
  cpuUsage:   [Number, String],
  ramPercent: [Number, String],
  cpuTemp:    [Number, String],
  disks:      { type: Array, default: () => [] },
  topProcess: Object
})

const tips = computed(() => {
  const list = []
  const cpu = Number(props.cpuUsage) || 0
  const ram = Number(props.ramPercent) || 0
  const temp = parseFloat(props.cpuTemp)

  if (cpu > 80) {
    list.push({
      level: cpu > 90 ? 'bad' : 'warn',
      text: props.topProcess
        ? `CPU sobrecargada. "${props.topProcess.name}" es el proceso que más consume (${props.topProcess.cpu}%).`
        : 'El uso de procesador es muy alto. Revisa los procesos en segundo plano.'
    })
  }
  if (ram > 85) {
    list.push({ level: ram > 92 ? 'bad' : 'warn', text: 'La memoria RAM está al límite. Cierra pestañas o aplicaciones pesadas.' })
  }
  if (temp > 85) {
    list.push({ level: 'bad', text: `Temperatura de CPU alta (${temp} °C). Verifica la ventilación del equipo.` })
  }
  props.disks.forEach(d => {
    if (Number(d.usePercent) > 85) {
      list.push({ level: Number(d.usePercent) > 92 ? 'bad' : 'warn', text: `La unidad ${d.mount} está al ${d.usePercent}%. Libera espacio con el Limpiador.` })
    }
  })
  return list
})
</script>
