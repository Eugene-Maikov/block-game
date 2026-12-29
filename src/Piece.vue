<script setup lang="ts">
import { shapes } from "./game";
defineProps<{ id: number }>();
</script>
<template>
  <span
    class="piece"
    :style="{ gridTemplateColumns: 'repeat(' + shapes[id].w + ',var(--unit))' }"
  >
    <i
      v-for="([x, y], k) in shapes[id].cells"
      :key="k"
      class="block"
      :style="{ gridColumn: x + 1, gridRow: y + 1 }"
    />
  </span>
</template>
