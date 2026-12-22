<script setup lang="ts">
import { useBrowserExports } from './browserExports'

/** The export of each file kept in this browser, one under another, each led by its app's name. */
const { files } = useBrowserExports()
</script>

<template>
  <div class="flex flex-col gap-4">
    <component :is="group.exportControl" v-for="group in files" :key="group.app" :name="group.name" />
  </div>
</template>
