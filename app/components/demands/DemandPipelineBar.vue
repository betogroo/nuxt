<script lang="ts">
  import type { IconName } from '~/components/ui/icons'
  import type { DemandStatus } from '~/utils/demandStatus'

  export interface DemandPipelineStage {
    status: DemandStatus
    step: number
    label: string
    icon: IconName
    color: string
    count: number
  }
</script>

<script setup lang="ts">
  withDefaults(
    defineProps<{
      stages: DemandPipelineStage[]
      activeStatus: string | null
      totalActive?: number
      returnsCount?: number
    }>(),
    {
      totalActive: 0,
      returnsCount: 0,
    },
  )

  const emit = defineEmits<{
    (e: 'select', status: string | null): void
  }>()
</script>

<template>
  <div class="demands-stage-tabs-scroll mb-3">
    <div class="demands-stage-tabs" data-testid="demands-stage-tabs" role="tablist">
      <button
        class="demands-stage-tab"
        :class="{ 'demands-stage-tab--active': !activeStatus }"
        data-testid="tab-stage-all"
        role="tab"
        type="button"
        @click="emit('select', null)"
      >
        <span>Todas</span>
        <span class="demands-stage-tab__count tabular-nums">{{ totalActive }}</span>
      </button>

      <button
        v-for="stage in stages"
        :key="stage.status"
        class="demands-stage-tab"
        :class="{ 'demands-stage-tab--active': activeStatus === stage.status }"
        :data-testid="`tab-stage-${stage.status}`"
        role="tab"
        type="button"
        @click="emit('select', stage.status)"
      >
        <span class="demands-stage-tab__step">{{ stage.step }}.</span>
        <span>{{ stage.label }}</span>
        <span
          class="demands-stage-tab__count tabular-nums"
          :class="{ 'demands-stage-tab__count--zero': stage.count === 0 }"
        >
          {{ stage.count }}
        </span>
      </button>

      <button
        v-if="returnsCount > 0"
        class="demands-stage-tab demands-stage-tab--warning"
        :class="{ 'demands-stage-tab--active': activeStatus === 'returns' }"
        data-testid="tab-stage-returns"
        role="tab"
        type="button"
        @click="emit('select', 'returns')"
      >
        <UiIcon color="warning" name="back" size="14" />
        <span>Retornos</span>
        <span class="demands-stage-tab__count tabular-nums">{{ returnsCount }}</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
  .tabular-nums {
    font-variant-numeric: tabular-nums;
  }

  .demands-stage-tabs-scroll {
    overflow-x: auto;
    padding-bottom: 2px;
  }

  .demands-stage-tabs {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-width: max-content;
    padding: 4px;
    border-radius: 10px;
    background-color: rgba(var(--v-theme-on-surface), 0.04);
    border: 1px solid rgba(var(--v-border-color), 0.14);
  }

  .demands-stage-tab {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 12px;
    border: none;
    border-radius: 7px;
    background: transparent;
    color: rgba(var(--v-theme-on-surface), 0.72);
    font-size: 0.8125rem;
    font-weight: 500;
    cursor: pointer;
    white-space: nowrap;
    transition:
      background-color 0.15s ease,
      color 0.15s ease,
      box-shadow 0.15s ease;
  }

  .demands-stage-tab:hover {
    background-color: rgba(var(--v-theme-on-surface), 0.06);
    color: rgb(var(--v-theme-on-surface));
  }

  .demands-stage-tab--active {
    background-color: rgb(var(--v-theme-surface));
    color: rgb(var(--v-theme-primary));
    font-weight: 700;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
  }

  .demands-stage-tab--warning {
    color: rgb(var(--v-theme-warning));
  }

  .demands-stage-tab__step {
    opacity: 0.6;
    font-size: 0.75rem;
  }

  .demands-stage-tab__count {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 20px;
    height: 18px;
    padding: 0 6px;
    border-radius: 9999px;
    font-size: 0.7rem;
    font-weight: 700;
    background-color: rgba(var(--v-theme-on-surface), 0.08);
  }

  .demands-stage-tab--active .demands-stage-tab__count {
    background-color: rgba(var(--v-theme-primary), 0.14);
    color: rgb(var(--v-theme-primary));
  }

  .demands-stage-tab__count--zero {
    opacity: 0.45;
  }
</style>
