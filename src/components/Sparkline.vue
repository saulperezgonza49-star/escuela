<template>
  <svg :viewBox="`0 0 ${w} ${h}`" preserveAspectRatio="none" class="block w-full" :style="{ height: h + 'px' }">
    <defs>
      <linearGradient :id="gid" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" :stop-color="color" stop-opacity="0.28" />
        <stop offset="100%" :stop-color="color" stop-opacity="0" />
      </linearGradient>
    </defs>
    <path v-if="points.length > 1" :d="area" :fill="`url(#${gid})`" />
    <path v-if="points.length > 1" :d="line" fill="none" :stroke="color" stroke-width="1.6" vector-effect="non-scaling-stroke" stroke-linejoin="round" />
  </svg>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  points: { type: Array, default: () => [] },
  max:    { type: Number, default: 0 },   // 0 = automático
  slots:  { type: Number, default: 30 },  // cantidad de puntos visibles
  color:  { type: String, default: 'var(--accent)' },
  h:      { type: Number, default: 44 }
})

const w = 300
const gid = 'spark-' + Math.random().toString(36).slice(2, 8)

const coords = computed(() => {
  const pts = props.points.slice(-props.slots).map(Number)
  const top = props.max || Math.max(1, ...pts) * 1.15
  const step = w / (props.slots - 1)
  const start = (props.slots - pts.length) * step
  return pts.map((v, i) => [start + i * step, props.h - 2 - (Math.min(v, top) / top) * (props.h - 4)])
})

const line = computed(() => coords.value.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' '))
const area = computed(() => {
  const c = coords.value
  if (!c.length) return ''
  return `${line.value} L${c[c.length - 1][0]},${props.h} L${c[0][0]},${props.h} Z`
})
</script>
