<script lang="ts" setup>
import { ref, computed } from "vue";

const stats = ref({
  str: 8,
  dex: 8,
  con: 8,
  int: 8,
  wis: 8,
  char: 8,
});

const maxPoints = ref(27);
const modifierMap: Record<number, number> = {
  8: -1,
  9: -1,
  10: 0,
  11: 0,
  12: 1,
  13: 1,
  14: 2,
  15: 2,
  16: 3,
  17: 3,
  18: 4,
  19: 4,
  20: 5,
};
const costMap: Record<number, number> = {
  8: 0,
  9: 1,
  10: 2,
  11: 3,
  12: 4,
  13: 5,
  14: 7,
  15: 9,
};

const getModifier = (score: number) => {
  return Math.floor((score - 10) / 2);
};

const currentPoints = computed(() => {
  return Object.values(stats.value).reduce((acc, val) => {
    return acc + (costMap[val] ?? 0);
  }, 0);
});

const canIncrease = (currentScore: number) => {
  const nextCost = costMap[currentScore + 1];
  const currentCost = costMap[currentScore];
  if (nextCost === undefined || currentCost === undefined) return false;

  const costToUpgrade = nextCost - currentCost;
  return maxPoints.value - currentPoints.value >= costToUpgrade;
};
</script>

<template>
  <div class="calculadora">
    <h1>Calculadora de Puntos</h1>
    <h2 :class="{ error: currentPoints > maxPoints }">
      Puntos Gastados: {{ currentPoints }} / {{ maxPoints }}
    </h2>

    <div v-for="(value, stat) in stats" :key="stat" class="stat-row">
      <span class="stat-name">{{ stat.toUpperCase() }}:</span>

      <button
        @click="stats[stat as keyof typeof stats]--"
        :disabled="value <= 8"
      >
        -
      </button>

      <span class="stat-value">{{ value }}</span>

      <button
        @click="stats[stat as keyof typeof stats]++"
        :disabled="!canIncrease(value)"
      >
        +
      </button>

      <span class="modifier"
        >Mod: {{ getModifier(value) >= 0 ? "+" : ""
        }}{{ getModifier(value) }}</span
      >
    </div>
  </div>
</template>

<style></style>
