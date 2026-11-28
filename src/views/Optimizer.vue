<template>
  <div class="space-y-5">
    <section class="card p-8 flex items-center gap-8 relative overflow-hidden">
      <div class="absolute -left-20 -bottom-28 w-80 h-80 rounded-full pointer-events-none"
        style="background: radial-gradient(closest-side, color-mix(in oklab, var(--accent) 14%, transparent), transparent)" />
      <div class="relative shrink-0 grid place-items-center w-24 h-24 rounded-3xl text-accent-text"
        style="background: color-mix(in oklab, var(--accent) 12%, transparent); border: 1px solid color-mix(in oklab, var(--accent) 25%, transparent)">
        <Icon name="sparkles" :size="40" :stroke="1.5" :class="{ 'animate-pulse': cleaning }" />
      </div>
      <div class="relative flex-1">
        <h2 class="text-[20px] font-semibold tracking-tight text-fg">Limpieza de archivos temporales</h2>
        <p class="mt-1.5 text-[13px] text-muted max-w-lg leading-relaxed">
          Elimina los archivos de la carpeta temporal de tu usuario (%TEMP%) que dejan instaladores, navegadores y otras aplicaciones.
          Los archivos que estén en uso se omiten automáticamente.
        </p>
        <button class="btn btn-primary mt-5 !px-5 !py-2.5" :disabled="cleaning" @click="$emit('run-cleaner')">
          <Icon :name="cleaning ? 'refresh' : 'sparkles'" :size="15" :class="{ 'animate-spin': cleaning }" />
          {{ cleaning ? 'Limpiando…' : 'Analizar y limpiar' }}
        </button>
      </div>
    </section>

    <Transition name="view">
      <div v-if="cleanResult && cleanResult.success" class="grid grid-cols-3 gap-5">
        <div class="card p-5">
          <p class="text-[11px] uppercase tracking-[.12em] text-subtle">Espacio liberado</p>
          <p class="mt-2 num text-[28px] font-semibold text-fg">{{ cleanResult.freedMB }} <span class="text-[14px] text-muted">MB</span></p>
        </div>
        <div class="card p-5">
          <p class="text-[11px] uppercase tracking-[.12em] text-subtle">Archivos eliminados</p>
          <p class="mt-2 num text-[28px] font-semibold text-fg">{{ cleanResult.deletedFilesCount }}</p>
        </div>
        <div class="card p-5 flex items-center gap-3">
          <span class="grid place-items-center w-10 h-10 rounded-full" style="background: color-mix(in oklab, var(--ok) 15%, transparent); color: var(--ok)">
            <Icon name="check" :size="18" :stroke="2.4" />
          </span>
          <p class="text-[12.5px] text-fg leading-snug">Limpieza completada correctamente.</p>
        </div>
      </div>
      <div v-else-if="cleanResult" class="card p-5 flex items-center gap-3" style="border-color: color-mix(in oklab, var(--bad) 35%, var(--line))">
        <span style="color: var(--bad)"><Icon name="alert" :size="18" /></span>
        <p class="text-[12.5px] text-fg">{{ cleanResult.message }}</p>
      </div>
    </Transition>
  </div>
</template>

<script setup>
import Icon from '../components/Icon.vue'

defineProps({
  cleaning:    { type: Boolean, default: false },
  cleanResult: { type: Object, default: null }
})
defineEmits(['run-cleaner'])
</script>
