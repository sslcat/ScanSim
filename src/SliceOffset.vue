<script setup lang="ts">
defineProps<{modelValue:number,label:string}>()
const emit=defineEmits<{ 'update:modelValue':[value:number] }>()
</script>
<template>
<label>{{label}} <output>{{modelValue}}</output>
<input type="range" min="-16" max="16" step="1" :aria-label="label" :value="modelValue"
 @input="emit('update:modelValue', Number(($event.target as HTMLInputElement).value))">
</label>
</template>
<style scoped>input{display:block;width:100%;margin:12px 0;accent-color:#64dbc8}output{float:right;font-variant-numeric:tabular-nums}</style>