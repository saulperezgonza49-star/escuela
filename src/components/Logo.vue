<template>
  <svg :width="size" :height="size" viewBox="0 0 32 32" aria-hidden="true">
    <defs>
      <linearGradient :id="gid" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="color-mix(in oklab, var(--accent) 70%, white)" />
        <stop offset="100%" stop-color="var(--accent)" />
      </linearGradient>
    </defs>
    <rect width="32" height="32" rx="9" :fill="`url(#${gid})`" />
    <path d="M6 17.5h4.6l2.6-6.5 4.2 11 2.6-6h6" fill="none" stroke="#04121a" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
  </svg>
</template>

<script setup>
defineProps({ size: { type: Number, default: 28 } })
const gid = 'logo-' + Math.random().toString(36).slice(2, 8)
</script>
