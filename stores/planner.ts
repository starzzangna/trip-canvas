import { defineStore } from "pinia";
import { sample, encode, decode, itinerary } from "../domain/trip";
export const usePlanner = defineStore("planner", () => {
  const plan = ref(sample()),
    day = ref(0);
  const current = computed(() => plan.value.days[day.value] ?? []);
  const totals = computed(() => plan.value.days.map(itinerary));
  const today = computed(() => totals.value[day.value] ?? itinerary([]));
  const total = computed(() => totals.value.reduce((s, v) => s + v.cost, 0));
  const history = ref<string[]>([]);
  const snapshot = () => encode(plan.value, day.value);
  function commit(fn: () => void) {
    const old = snapshot();
    fn();
    if (old !== snapshot()) history.value = [...history.value.slice(-19), old];
  }
  function restore(value: string) {
    const data = decode(value);
    if (!data) return false;
    plan.value = data.plan;
    day.value = data.day;
    return true;
  }
  function undo() {
    const last = history.value.pop();
    if (last) restore(last);
  }
  return {
    plan,
    day,
    today,
    current,
    totals,
    total,
    history,
    commit,
    restore,
    undo,
    snapshot,
  };
});
