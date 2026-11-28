<template>
  <div class="space-y-5">
    <!-- GPU y placa base -->
    <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
      <div class="card p-5 flex items-start gap-4">
        <span class="grid place-items-center w-11 h-11 rounded-xl bg-surface-2 text-accent-text shrink-0"><Icon name="gpu" :size="20" /></span>
        <div class="min-w-0">
          <p class="text-[11px] uppercase tracking-[.12em] text-subtle">Tarjeta gráfica</p>
          <p class="mt-1 text-[14px] font-semibold text-fg truncate">{{ hardwareSpecs.gpu }}</p>
          <p class="mt-0.5 text-[12px] text-muted">VRAM <span class="num">{{ hardwareSpecs.vram }}</span></p>
        </div>
      </div>
      <div class="card p-5 flex items-start gap-4">
        <span class="grid place-items-center w-11 h-11 rounded-xl bg-surface-2 text-accent-text shrink-0"><Icon name="board" :size="20" /></span>
        <div class="min-w-0">
          <p class="text-[11px] uppercase tracking-[.12em] text-subtle">Placa base</p>
          <p class="mt-1 text-[14px] font-semibold text-fg truncate">{{ hardwareSpecs.motherboard }}</p>
          <p class="mt-0.5 text-[12px] text-muted">BIOS <span class="num">{{ hardwareSpecs.biosVersion }}</span></p>
        </div>
      </div>
    </div>

    <!-- Plan de energía -->
    <div class="card p-5">
      <h3 class="text-[14px] font-semibold text-fg">Plan de energía</h3>
      <p class="text-[12px] text-muted mt-0.5">Cambia el plan de energía activo de Windows.</p>
      <div class="mt-4 grid grid-cols-3 gap-3">
        <button v-for="plan in plans" :key="plan.key" :disabled="changingPlan"
          class="group relative text-left p-4 rounded-xl border bg-surface-2 transition-colors cursor-pointer disabled:opacity-50"
          :class="powerPlan.active === plan.key ? 'border-accent' : 'border-line hover:border-accent'"
          :style="powerPlan.active === plan.key ? { background: 'color-mix(in oklab, var(--accent) 8%, var(--surface-2))' } : {}"
          @click="$emit('set-power-plan', plan.key)">
          <span v-if="powerPlan.active === plan.key" class="chip absolute top-3 right-3 !text-accent-text" style="border-color: color-mix(in oklab, var(--accent) 40%, transparent)">
            <Icon name="check" :size="11" :stroke="2.6" /> Activo
          </span>
          <span class="grid place-items-center w-9 h-9 rounded-lg text-accent-text" style="background: color-mix(in oklab, var(--accent) 12%, transparent)">
            <Icon :name="plan.icon" :size="17" />
          </span>
          <p class="mt-3 text-[13px] font-semibold text-fg">{{ plan.label }}</p>
          <p class="mt-0.5 text-[11.5px] text-muted leading-snug">{{ plan.desc }}</p>
          <p v-if="powerPlan.available.length && !powerPlan.available.includes(plan.key)" class="mt-1.5 text-[10.5px] text-subtle">
            No instalado en este equipo
          </p>
        </button>
      </div>
    </div>

    <!-- Aplicaciones de arranque -->
    <div class="card">
      <div class="flex items-center justify-between p-5 pb-4">
        <div>
          <h3 class="text-[14px] font-semibold text-fg">Aplicaciones de inicio</h3>
          <p class="text-[12px] text-muted mt-0.5">Programas configurados para abrirse al iniciar Windows.</p>
        </div>
        <span class="chip num">{{ startupApps.length }}</span>
      </div>
      <div class="overflow-auto max-h-80">
        <table class="table">
          <thead>
            <tr><th>Programa</th><th class="w-56">Ubicación</th><th>Comando</th></tr>
          </thead>
          <tbody>
            <tr v-for="(item, i) in startupApps" :key="i">
              <td class="font-semibold text-fg">{{ item.Name }}</td>
              <td class="num text-[11px] text-muted truncate max-w-56" :title="item.Location">{{ item.Location }}</td>
              <td class="num text-[11px] text-subtle truncate max-w-xs" :title="item.Command">{{ item.Command }}</td>
            </tr>
            <tr v-if="!startupApps.length">
              <td colspan="3" class="py-10 text-center text-subtle">{{ loadingStartup ? 'Cargando aplicaciones de inicio…' : 'No se encontraron aplicaciones de inicio.' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<script setup>
import Icon from '../components/Icon.vue'

defineProps({
  hardwareSpecs:  { type: Object, default: () => ({ gpu: 'Cargando…', vram: '—', motherboard: 'Cargando…', biosVersion: '—' }) },
  startupApps:    { type: Array, default: () => [] },
  loadingStartup: { type: Boolean, default: false },
  changingPlan:   { type: Boolean, default: false },
  powerPlan:      { type: Object, default: () => ({ active: null, available: [] }) }
})
defineEmits(['set-power-plan'])

const plans = [
  { key: 'high',     label: 'Alto rendimiento', icon: 'rocket', desc: 'Máxima potencia, mayor consumo.' },
  { key: 'balanced', label: 'Equilibrado',      icon: 'scale',  desc: 'Recomendado por Windows.' },
  { key: 'saver',    label: 'Ahorro de energía', icon: 'leaf',  desc: 'Alarga la batería, reduce potencia.' }
]
</script>
