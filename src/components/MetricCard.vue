<template>
  <div class="card p-5 flex flex-col">
    <div class="flex items-center justify-between">
      <div class="flex items-center gap-2.5">
        <span class="grid place-items-center w-8 h-8 rounded-lg bg-surface-2 text-muted"><Icon :name="icon" :size="16" /></span>
        <h3 class="text-[13px] font-semibold text-fg">{{ title }}</h3>
      </div>
      <div class="flex items-center gap-2"><slot name="chips" /></div>
    </div>

    <div class="mt-5 flex items-center gap-6">
      <GaugeRing :value="value" :size="104" :stroke="9" :color="color">
        <div>
          <div class="num text-[26px] font-semibold leading-none text-fg">{{ Math.round(Number(value) || 0) }}<span class="text-[13px] text-muted">%</span></div>
        </div>
      </GaugeRing>
      <div class="flex-1 min-w-0">
        <slot name="details" />
        <div class="mt-3">
          <Sparkline :points="history" :max="100" :color="color" />
          <p class="mt-1 text-[10.5px] text-subtle">Últimos 60 segundos</p>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import Icon from './Icon.vue'
import GaugeRing from './GaugeRing.vue'
import Sparkline from './Sparkline.vue'

const props = defineProps({
  title:   { type: String, required: true },
  icon:    { type: String, default: 'activity' },
  value:   { type: [Number, String], default: 0 },
  history: { type: Array, default: () => [] },
  warnAt:  { type: Number, default: 70 },
  badAt:   { type: Number, default: 85 }
})

const color = computed(() => {
  const v = Number(props.value) || 0
  if (v >= props.badAt) return 'var(--bad)'
  if (v >= props.warnAt) return 'var(--warn)'
  return 'var(--accent)'
})
</script>
