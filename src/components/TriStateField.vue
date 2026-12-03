<!-- src/components/TriStateField.vue — pilihan 3 status: Ya / Tidak / Belum ada info (true / false / null).
     Dipakai AddSpotSheet dan SuggestChangeSheet untuk kolom baru v0.3.0.
     props { modelValue (true | false | null), label, name } · emits { update:modelValue }. -->

<script setup>
import { UNKNOWN_LABEL } from '../lib/spotView';

defineProps({
  modelValue: { type: null, default: null }, // true | false | null
  label: { type: String, required: true },
  name: { type: String, required: true }, // dasar id dan name radio, harus unik per form
});
defineEmits(['update:modelValue']);
</script>

<template>
  <fieldset class="mb-3">
    <legend class="form-label fs-6 mb-2">{{ label }}</legend>
    <div class="d-flex flex-wrap gap-2">
      <input type="radio" class="btn-check" :name="name" :id="name + '-yes'"
        :checked="modelValue === true" @change="$emit('update:modelValue', true)" />
      <label class="tri-chip" :for="name + '-yes'">Ya</label>
      <input type="radio" class="btn-check" :name="name" :id="name + '-no'"
        :checked="modelValue === false" @change="$emit('update:modelValue', false)" />
      <label class="tri-chip" :for="name + '-no'">Tidak</label>
      <input type="radio" class="btn-check" :name="name" :id="name + '-unknown'"
        :checked="modelValue === null" @change="$emit('update:modelValue', null)" />
      <label class="tri-chip" :for="name + '-unknown'">{{ UNKNOWN_LABEL }}</label>
    </div>
  </fieldset>
</template>

<style scoped>
/* Sama dengan .chip-btn di AddSpotSheet / SuggestChangeSheet */
.tri-chip {
  display: inline-flex; align-items: center; min-height: 46px; padding: 9px 13px; cursor: pointer;
  border: 1px solid var(--singgah-line); border-radius: 13px; background: var(--singgah-card);
  color: var(--singgah-muted); font-size: 0.83rem; font-weight: 600;
}
.tri-chip:hover { background: var(--bs-tertiary-bg); color: var(--bs-body-color); }
.btn-check:checked + .tri-chip {
  background: var(--bs-primary-bg-subtle); border-color: var(--bs-primary);
  color: var(--bs-primary-text-emphasis); box-shadow: inset 0 0 0 1px var(--bs-primary);
}
.btn-check:focus-visible + .tri-chip { outline: 0; box-shadow: 0 0 0 0.25rem rgba(var(--bs-primary-rgb), 0.25); }
</style>
