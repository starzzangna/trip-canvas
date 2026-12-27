<script setup lang="ts">
const {
  app: { baseURL },
  public: { staticDemo },
} = useRuntimeConfig();
import { Search } from "@lucide/vue";
import { useQuery } from "@tanstack/vue-query";
import { place, searchPlaces, type Stop } from "../domain/trip";
defineProps<{ day: number; current: Stop[] }>();
const emit = defineEmits<{ add: [id: number]; choose: [id: number] }>();
const search = ref(""),
  term = ref(""),
  category = ref("전체");

const query = useQuery({
  queryKey: computed(() => ["places", term.value] as const),
  queryFn: ({ queryKey, signal }) =>
    staticDemo
      ? searchPlaces(queryKey[1])
      : $fetch<number[]>("/api/places", {
          query: { q: queryKey[1] },
          retry: 0,
          timeout: 7000,
          signal,
        }),
});
const result = computed(() =>
  (query.data.value ?? [])
    .map(place)
    .filter((p) => category.value === "전체" || p.type === category.value),
);

let timer: ReturnType<typeof setTimeout>;
watch(search, (s) => {
  clearTimeout(timer);
  timer = setTimeout(() => (term.value = s.trim()), 180);
});

onBeforeUnmount(() => clearTimeout(timer));
</script>
<template>
  <h2 id="modal-heading">장소 찾기</h2>
  <p>서울 도심 추천 장소 10곳 · Day {{ day + 1 }}</p>
  <label class="field"
    ><Search :size="19" /><input
      data-first
      v-model="search"
      maxlength="50"
      aria-label="장소 검색"
      placeholder="장소명, 지역, 유형으로 검색"
  /></label>
  <div class="filters">
    <button
      v-for="c in [
        '전체',
        '고궁',
        '거리',
        '시장',
        '공원',
        '전시',
        '광장',
        '산책',
      ]"
      :key="c"
      :aria-pressed="category === c"
      @click="category = c"
    >
      {{ c }}
    </button>
  </div>
  <div class="results">
    <p v-if="query.isFetching.value || search.trim() !== term" role="status">
      장소를 찾고 있습니다…
    </p>
    <div v-else-if="query.isError.value" role="alert">
      장소를 불러오지 못했습니다.
      <button class="link" @click="query.refetch()">다시 시도</button>
    </div>
    <div v-else-if="!result.length">
      검색 결과가 없습니다.
      <button
        class="link"
        @click="
          search = '';
          category = '전체';
        "
      >
        검색 초기화
      </button>
    </div>
    <div v-for="p in result" v-else :key="p.id" class="found">
      <button @click="emit('choose', p.id)">
        <img
          :src="baseURL + 'places/' + p.id + '.jpg'"
          alt=""
          width="60"
          height="54"
        /><span
          ><b>{{ p.name }}</b
          ><small>{{ p.area }} · {{ p.type }} · {{ p.stay }}분</small></span
        >
      </button>
      <button
        class="add"
        :aria-label="p.name + ' 추가'"
        :disabled="current.some((s) => s.id === p.id)"
        @click="emit('add', p.id)"
      >
        {{ current.some((s) => s.id === p.id) ? "추가됨" : "+ 추가" }}
      </button>
    </div>
  </div>
</template>
