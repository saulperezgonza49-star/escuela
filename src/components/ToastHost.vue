<template>
  <div class="fixed bottom-5 right-5 z-50 flex flex-col gap-2 w-80 pointer-events-none">
    <TransitionGroup name="toast">
      <div
        v-for="t in toasts" :key="t.id"
        class="card pointer-events-auto flex items-start gap-3 p-3.5 pr-2 text-[12.5px] leading-snug"
        style="box-shadow: 0 12px 32px rgb(0 0 0 / .25)"
      >
        <span class="mt-0.5 shrink-0 grid place-items-center w-5 h-5 rounded-full" :style="{ background: tone(t.type, 15), color: tone(t.type) }">
          <Icon :name="icon(t.type)" :size="12" :stroke="2.4" />
        </span>
        <p class="flex-1 text-fg whitespace-pre-line">{{ t.message }}</p>
        <button class="no-drag p-1 rounded-md text-subtle hover:text-fg cursor-pointer" @click="dismissToast(t.id)" aria-label="Cerrar">
          <Icon name="x" :size="14" />
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>

<script setup>
import Icon from './Icon.vue'
import { toasts, dismissToast } from '../composables/ui.js'

const vars = { success: '--ok', error: '--bad', warn: '--warn', info: '--accent' }
const tone = (type, pct) => pct
  ? `color-mix(in oklab, var(${vars[type] || '--accent'}) ${pct}%, transparent)`
  : `var(${vars[type] || '--accent'})`
const icon = (type) => ({ success: 'check', error: 'x', warn: 'alert' }[type] || 'info')
</script>

<style scoped>
.toast-enter-active, .toast-leave-active { transition: all .22s ease; }
.toast-enter-from { opacity: 0; transform: translateY(8px) scale(.98); }
.toast-leave-to   { opacity: 0; transform: translateX(16px); }
</style>
