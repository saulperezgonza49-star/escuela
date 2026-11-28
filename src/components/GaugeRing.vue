<template>
  <div class="relative inline-grid place-items-center" :style="{ width: size + 'px', height: size + 'px' }">
    <svg :width="size" :height="size" :viewBox="`0 0 ${size} ${size}`" class="-rotate-90">
      <circle :cx="c" :cy="c" :r="r" fill="none" stroke="var(--surface-2)" :stroke-width="stroke" />
      <circle
        :cx="c" :cy="c" :r="r" fill="none"
        :stroke="color" :stroke-width="stroke" stroke-linecap="round"
        :stroke-dasharray="circ" :stroke-dashoffset="offset"
        style="transition: stroke-dashoffset .7s cubic-bezier(.2,.8,.2,1), stroke .3s"
      />
    </svg>
    <div class="absolute inset-0 grid place-items-center text-center">
      <slot />
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  value:  { type: [Number, String], default: 0 },
  size:   { type: Number, default: 96 },
  stroke: { type: Number, default: 8 },
  color:  { type: String, default: 'var(--accent)' }
})

const c = computed(() => props.size / 2)
const r = computed(() => (props.size - props.stroke) / 2)
const circ = computed(() => 2 * Math.PI * r.value)
const offset = computed(() => {
  const v = Math.min(100, Math.max(0, Number(props.value) || 0))
  return circ.value * (1 - v / 100)
})
</script>
