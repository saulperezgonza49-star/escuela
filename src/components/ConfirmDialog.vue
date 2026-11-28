<template>
  <Transition name="fade">
    <div v-if="confirmState.open" class="fixed inset-0 z-40 grid place-items-center bg-black/50 backdrop-blur-[2px] no-drag" @click.self="closeConfirm(false)">
      <div class="card w-[400px] p-6" role="dialog" aria-modal="true" style="box-shadow: 0 24px 64px rgb(0 0 0 / .35)">
        <div class="flex items-start gap-4">
          <span class="shrink-0 grid place-items-center w-10 h-10 rounded-xl"
            :style="{ background: `color-mix(in oklab, var(${confirmState.danger ? '--bad' : '--accent'}) 14%, transparent)`, color: `var(${confirmState.danger ? '--bad' : '--accent'})` }">
            <Icon :name="confirmState.danger ? 'alert' : 'info'" :size="18" />
          </span>
          <div>
            <h3 class="text-[15px] font-semibold text-fg">{{ confirmState.title }}</h3>
            <p class="mt-1.5 text-[12.5px] leading-relaxed text-muted">{{ confirmState.message }}</p>
          </div>
        </div>
        <div class="mt-6 flex justify-end gap-2">
          <button class="btn" @click="closeConfirm(false)">Cancelar</button>
          <button ref="okBtn" class="btn" :class="confirmState.danger ? 'btn-danger' : 'btn-primary'" @click="closeConfirm(true)">
            {{ confirmState.confirmLabel }}
          </button>
        </div>
      </div>
    </div>
  </Transition>
</template>

<script setup>
import { onMounted, onUnmounted } from 'vue'
import Icon from './Icon.vue'
import { confirmState, closeConfirm } from '../composables/ui.js'

const onKey = (e) => { if (confirmState.open && e.key === 'Escape') closeConfirm(false) }
onMounted(() => window.addEventListener('keydown', onKey))
onUnmounted(() => window.removeEventListener('keydown', onKey))
</script>

<style scoped>
.fade-enter-active, .fade-leave-active { transition: opacity .15s ease; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>
