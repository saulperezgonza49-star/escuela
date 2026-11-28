import { reactive } from 'vue'

// ── Notificaciones (toasts) ──────────────────────────────────────────
export const toasts = reactive([])
let toastId = 0

export function toast(message, type = 'info', timeout = 4000) {
  const id = ++toastId
  toasts.push({ id, message, type })
  setTimeout(() => dismissToast(id), timeout)
}
export function dismissToast(id) {
  const i = toasts.findIndex(t => t.id === id)
  if (i !== -1) toasts.splice(i, 1)
}

// ── Diálogo de confirmación ──────────────────────────────────────────
export const confirmState = reactive({
  open: false, title: '', message: '', confirmLabel: 'Confirmar', danger: false, resolve: null
})

export function confirmAction({ title, message, confirmLabel = 'Confirmar', danger = false }) {
  return new Promise(resolve => {
    Object.assign(confirmState, { open: true, title, message, confirmLabel, danger, resolve })
  })
}
export function closeConfirm(result) {
  if (confirmState.resolve) confirmState.resolve(result)
  confirmState.open = false
  confirmState.resolve = null
}
