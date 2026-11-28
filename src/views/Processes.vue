<template>
  <div class="card flex flex-col min-h-0">
    <div class="flex items-center justify-between gap-4 p-5 pb-4">
      <div>
        <h3 class="text-[14px] font-semibold text-fg">Procesos con mayor consumo</h3>
        <p class="text-[12px] text-muted mt-0.5">Los 10 procesos que más CPU usan. Se actualiza cada 5 segundos.</p>
      </div>
      <label class="relative">
        <span class="absolute left-3 top-1/2 -translate-y-1/2 text-subtle"><Icon name="search" :size="14" /></span>
        <input v-model="query" type="search" placeholder="Filtrar por nombre"
          class="w-56 pl-9 pr-3 py-2 rounded-lg text-[12px] bg-surface-2 border border-line text-fg placeholder:text-subtle outline-none focus:border-accent" />
      </label>
    </div>

    <div class="overflow-auto">
      <table class="table">
        <thead>
          <tr>
            <th class="w-24">PID</th>
            <th>Proceso</th>
            <th class="w-48">CPU</th>
            <th class="w-24">Memoria</th>
            <th class="w-36 text-right">Acción</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="proc in filtered" :key="proc.pid">
            <td class="num text-subtle">{{ proc.pid }}</td>
            <td class="num font-semibold text-fg">{{ proc.name }}</td>
            <td>
              <div class="flex items-center gap-3">
                <div class="bar flex-1"><span :style="{ width: Math.min(100, proc.cpu) + '%', background: tone(proc.cpu) }" /></div>
                <span class="num w-12 text-right text-fg">{{ proc.cpu }}%</span>
              </div>
            </td>
            <td class="num text-muted">{{ proc.mem }}%</td>
            <td class="text-right">
              <button class="btn btn-sm btn-danger" @click="$emit('kill-process', proc)">
                <Icon name="x" :size="12" :stroke="2.4" /> Finalizar
              </button>
            </td>
          </tr>
          <tr v-if="!filtered.length">
            <td colspan="5" class="py-10 text-center text-subtle">{{ processesList.length ? 'Ningún proceso coincide con el filtro.' : 'Leyendo procesos…' }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import Icon from '../components/Icon.vue'

const props = defineProps({ processesList: { type: Array, default: () => [] } })
defineEmits(['kill-process'])

const query = ref('')
const filtered = computed(() => {
  const q = query.value.trim().toLowerCase()
  return q ? props.processesList.filter(p => p.name.toLowerCase().includes(q)) : props.processesList
})
const tone = (v) => Number(v) > 50 ? 'var(--bad)' : Number(v) > 20 ? 'var(--warn)' : 'var(--accent)'
</script>
