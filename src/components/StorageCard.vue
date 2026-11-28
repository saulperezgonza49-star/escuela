<template>
  <div class="card p-5">
    <div class="flex items-center gap-2.5 mb-4">
      <span class="grid place-items-center w-8 h-8 rounded-lg bg-surface-2 text-muted"><Icon name="disk" :size="16" /></span>
      <h3 class="text-[13px] font-semibold text-fg">Almacenamiento</h3>
    </div>

    <div v-if="!disks.length" class="text-[12px] text-subtle py-4">Leyendo unidades…</div>

    <div class="space-y-4">
      <div v-for="disk in disks" :key="disk.mount">
        <div class="flex items-baseline justify-between mb-1.5">
          <span class="num text-[13px] font-semibold text-fg">{{ disk.mount }}</span>
          <span class="num text-[11.5px] text-muted">
            {{ disk.usedGB }} / {{ disk.sizeGB }} GB
            <span class="ml-2 font-semibold" :style="{ color: tone(disk.usePercent) }">{{ disk.usePercent }}%</span>
          </span>
        </div>
        <div class="bar"><span :style="{ width: disk.usePercent + '%', background: tone(disk.usePercent) }" /></div>
        <p class="mt-1 text-[10.5px] text-subtle num">{{ (disk.sizeGB - disk.usedGB).toFixed(1) }} GB libres</p>
      </div>
    </div>
  </div>
</template>

<script setup>
import Icon from './Icon.vue'

defineProps({ disks: { type: Array, default: () => [] } })

const tone = (p) => Number(p) > 90 ? 'var(--bad)' : Number(p) > 80 ? 'var(--warn)' : 'var(--accent)'
</script>
