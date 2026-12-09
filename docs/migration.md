# Migrating the slice slider

The isolated Vue 2 fixture in migration/vue2-slider.cjs takes value and emits input. A Vue 2 parent binds v-model and the browser test verifies one ArrowRight increments the value once. Only the test loads the legacy Vue runtime.

The production Vue 3 component in src/SliceOffset.vue takes modelValue and emits update:modelValue. The same v-model syntax in App.vue writes through a computed setter to Vuex. The live test moves the slider from zero to one on the sagittal plane, checks the parent display and HTTP request for index 17, then verifies the value after saving and restoring. This exercise covers a specific component contract and Vuex registration.