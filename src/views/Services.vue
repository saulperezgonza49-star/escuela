<template>
  <div class="card flex flex-col min-h-0">
    <div class="flex items-center justify-between gap-4 p-5 pb-4">
      <div>
        <h3 class="text-[14px] font-semibold text-fg">Servicios de Windows</h3>
        <p v-if="isAdmin" class="text-[12px] mt-0.5 flex items-center gap-1.5" style="color: var(--ok)">
          <Icon name="shield" :size="12" /> Con permisos de administrador: puedes detener servicios.
        </p>
        <p v-else class="text-[12px] text-muted mt-0.5">
          Detener servicios requiere permisos de administrador.
          <button class="no-drag text-accent-text font-semibold hover:underline cursor-pointer" @click="$emit('request-admin')">Reiniciar como admin</button>
        </p>
      </div>
      <div class="flex items-center gap-2">
        <label class="flex items-center gap-2 text-[12px] text-muted cursor-pointer select-none">
          <input v-model="onlyRunning" type="checkbox" class="accent-[var(--accent)]" /> Solo activos
        </label>
        <label class="relative">
          <span class="absolute left-3 top-1/2 -translate-y-1/2 text-subtle"><Icon name="search" :size="14" /></span>
          <input v-model="query" type="search" placeholder="Buscar servicio"
            class="w-52 pl-9 pr-3 py-2 rounded-lg text-[12px] bg-surface-2 border border-line text-fg placeholder:text-subtle outline-none focus:border-accent" />
        </label>
        <button class="btn" :disabled="loading" @click="$emit('refresh')" title="Actualizar">
          <Icon name="refresh" :size="14" :class="{ 'animate-spin': loading }" />
        </button>
      </div>
    </div>

    <div class="overflow-auto max-h-[calc(100vh-230px)]">
      <table class="table">
        <thead>
          <tr><th>Servicio</th><th class="w-36">Inicio</th><th class="w-32">Estado</th><th class="w-32 text-right">Acción</th></tr>
        </thead>
        <tbody>
          <tr v-for="svc in filtered" :key="svc.Name">
            <td>
              <p class="font-semibold text-fg">{{ svc.DisplayName || svc.Name }}</p>
              <p class="num text-[10.5px] text-subtle">{{ svc.Name }}</p>
            </td>
            <td class="text-muted">{{ startTypes[svc.StartType] || '—' }}</td>
            <td>
              <span class="chip" :style="svc.Status === 4 ? { color: 'var(--ok)', borderColor: 'color-mix(in oklab, var(--ok) 35%, transparent)' } : {}">
                <span class="w-1.5 h-1.5 rounded-full" :style="{ background: svc.Status === 4 ? 'var(--ok)' : 'var(--subtle)' }" />
                {{ svc.Status === 4 ? 'Activo' : 'Detenido' }}
              </span>
            </td>
            <td class="text-right">
              <button v-if="svc.Status === 4" class="btn btn-sm btn-danger" @click="$emit('stop-service', svc)">
                <Icon name="stop" :size="11" /> Detener
              </button>
            </td>
          </tr>
          <tr v-if="!filtered.length">
            <td colspan="4" class="py-10 text-center text-subtle">{{ loading ? 'Cargando servicios…' : 'No hay servicios que coincidan.' }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import Icon from '../components/Icon.vue'

const props = defineProps({
  windowsServices: { type: Array, default: () => [] },
  loading:         { type: Boolean, default: false },
  isAdmin:         { type: Boolean, default: null }
})
defineEmits(['stop-service', 'refresh', 'request-admin'])

const startTypes = { 0: 'Arranque', 1: 'Sistema', 2: 'Automático', 3: 'Manual', 4: 'Deshabilitado' }
const query = ref('')
const onlyRunning = ref(true)

const filtered = computed(() => {
  const q = query.value.trim().toLowerCase()
  return props.windowsServices.filter(s =>
    (!onlyRunning.value || s.Status === 4) &&
    (!q || (s.DisplayName || '').toLowerCase().includes(q) || s.Name.toLowerCase().includes(q))
  )
})
</script>
