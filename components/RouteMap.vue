<script setup lang="ts">
const {
  app: { baseURL },
} = useRuntimeConfig();
import {
  Plus,
  Minus,
  Scan,
  MapPin,
  Landmark,
  Trees,
  TrainFront,
  RotateCcw,
} from "@lucide/vue";
import type { Map as MapInstance } from "maplibre-gl";
import { place, type Place } from "../domain/trip";
const props = defineProps<{ ids: number[]; selected?: number }>();
const emit = defineEmits<{ choose: [id: number]; credits: [] }>();
const canvas = ref<HTMLDivElement>(),
  root = ref<HTMLDivElement>();
let map: MapInstance | undefined,
  observer: ResizeObserver | undefined,
  disposed = false;
const ready = ref(false),
  error = ref(false),
  epoch = ref(0);
const route = computed(() => props.ids.map(place));
type Point = [number, number];
const NW: Point = [126.93603515625, 37.61423141542417],
  SE: Point = [127.0458984375, 37.54457732085582];
const labels: [string, number, number, string][] = [
  ["종로구", 126.9831, 37.5767, "area"],
  ["중구", 126.995, 37.562, "area"],
  ["삼청동", 126.9813, 37.589, "area"],
  ["서촌", 126.969, 37.5807, "area"],
  ["명동", 126.983, 37.5634, "area"],
  ["혜화동", 127.0015, 37.588, "area"],
  ["을지로", 126.9988, 37.5665, "street"],
  ["사직공원", 126.9675, 37.576, "park"],
  ["창경궁", 126.9967, 37.5794, "palace"],
  ["종묘", 126.9944, 37.5745, "palace"],
  ["서울광장", 126.9781, 37.5656, "park"],
  ["청계천", 126.9898, 37.5694, "water"],
  ["낙산공원", 127.0075, 37.58, "park"],
  ["광화문역", 126.9766, 37.5716, "station"],
  ["종로3가역", 126.9918, 37.571, "station"],
  ["동대문역", 127.0105, 37.571, "station"],
  ["안국역", 126.9853, 37.5763, "station"],
  ["독립문역", 126.9576, 37.5745, "station"],
  ["을지로입구역", 126.9821, 37.566, "station"],
  ["남산공원", 126.9903, 37.551, "park"],
  ["성균관대", 126.9936, 37.589, "street"],
  ["덕수궁", 126.9748, 37.566, "palace"],
  ["청와대", 126.9749, 37.5867, "palace"],
  ["한양도성", 127.0038, 37.5926, "street"],
  ["인왕산", 126.9597, 37.584, "park"],
  ["삼청공원", 126.9855, 37.594, "park"],
  ["서울역", 126.97, 37.555, "station"],
  ["충무로역", 126.9945, 37.5612, "station"],
  ["동대문구", 127.027, 37.576, "area"],
  ["장충동", 127.0068, 37.559, "area"],
];
const bounds = computed(() => {
  const ps = route.value.length ? route.value : [place(0), place(9)];
  const xs = ps.map((p) => p.lon),
    ys = ps.map((p) => p.lat);
  const x = (Math.min(...xs) + Math.max(...xs)) / 2,
    y = (Math.min(...ys) + Math.max(...ys)) / 2;
  const w = Math.max(0.006, (Math.max(...xs) - Math.min(...xs)) / 2),
    h = Math.max(0.004, (Math.max(...ys) - Math.min(...ys)) / 2);
  return { x, y, w, h };
});
function project(p: Pick<Place, "lon" | "lat">): Point {
  const { lon, lat } = p,
    b = bounds.value;
  // 지도 객체는 Vue의 반응형 상태 밖에 있어 이동 횟수를 구독합니다.
  void epoch.value;
  if (ready.value && map && map.getContainer().clientWidth) {
    const pt = map.project([lon, lat]);
    return [
      (100 * pt.x) / map.getContainer().clientWidth,
      (100 * pt.y) / map.getContainer().clientHeight,
    ];
  }
  return [50 + (29 * (lon - b.x)) / b.w, 50 - (21 * (lat - b.y)) / b.h];
}
const dots = computed(() => route.value.map((p) => project(p)));
const path = computed(() => dots.value.map((v) => v.join(",")).join(" "));
const pos = ([x, y]: number[]) => ({ left: x + "%", top: y + "%" });
const bg = computed(() => {
  const a = project({ lon: NW[0], lat: NW[1] }),
    b = project({ lon: SE[0], lat: SE[1] });
  return { ...pos(a), width: b[0] - a[0] + "%", height: b[1] - a[1] + "%" };
});
const names = computed(() => {
  const used: Point[] = [];
  const width = root.value?.clientWidth || 800,
    height = root.value?.clientHeight || 700;
  return labels.flatMap(([name, lon, lat, kind]) => {
    const point = project({ lon, lat });
    if (
      [...dots.value, ...used].some(
        ([x, y]) =>
          Math.abs(x - point[0]) * width < 9400 &&
          Math.abs(y - point[1]) * height < 5700,
      )
    )
      return [];
    used.push(point);
    return [{ name, kind, point }];
  });
});
function fit() {
  if (!map || !root.value?.clientWidth) return;
  const { x, y, w, h } = bounds.value;
  const narrow = root.value.clientWidth < 520 || root.value.clientHeight < 490;
  map.resize();
  map.fitBounds(
    [
      [x - w, y - h],
      [x + w, y + h],
    ],
    {
      padding: {
        top: narrow ? 100 : 156,
        bottom: narrow ? 105 : 165,
        left: narrow ? 57 : 125,
        right: narrow ? 57 : 125,
      },
      maxZoom: 15.2,
      duration: 0,
    },
  );
  epoch.value++;
}
function cleanup() {
  observer?.disconnect();
  map?.remove();
  map = undefined;
  ready.value = false;
}
function fail() {
  error.value = true;
  cleanup();
}
async function load() {
  if (map) cleanup();
  error.value = false;
  try {
    const gl = await import("maplibre-gl");
    if (disposed || !canvas.value || !root.value) return;
    map = new gl.Map({
      container: canvas.value,
      style: {
        version: 8,
        sources: {
          city: {
            type: "image",
            url: baseURL + "seoul.webp",
            coordinates: [
              [NW[0], NW[1]],
              [SE[0], NW[1]],
              [SE[0], SE[1]],
              [NW[0], SE[1]],
            ],
          },
        },
        layers: [
          {
            id: "city",
            type: "raster",
            source: "city",
            paint: { "raster-fade-duration": 0 },
          },
        ],
      },
      attributionControl: false,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      keyboard: false,
      maxBounds: [
        [NW[0], SE[1]],
        [SE[0], NW[1]],
      ],
      center: [126.985, 37.577],
      zoom: 14,
      maxZoom: 16.4,
      fadeDuration: 0,
    });
    map.getCanvas().tabIndex = -1;
    map.touchZoomRotate.disableRotation();
    map.on("move", () => epoch.value++);
    map.once("error", () => queueMicrotask(fail));
    map.once("load", () => {
      fit();
      ready.value = true;
      performance.mark("trip-map-ready");
    });
    observer = new ResizeObserver(fit);
    observer.observe(root.value);
  } catch {
    fail();
  }
}
watch(() => props.ids.join(","), fit);
let visible: IntersectionObserver | undefined;
onMounted(() => {
  if (!root.value) return;
  visible = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) {
      visible?.disconnect();
      load();
    }
  });
  visible.observe(root.value);
});
onBeforeUnmount(() => {
  visible?.disconnect();
  disposed = true;
  cleanup();
});
</script>
<template>
  <section ref="root" class="geo" aria-label="서울 여행 동선 지도">
    <img
      v-if="!ready"
      class="base"
      :style="bg"
      :src="baseURL + 'seoul.webp'"
      loading="lazy"
      alt=""
    />
    <div ref="canvas" class="map-frame" :class="{ ready }" aria-hidden="true" />
    <div class="overlay">
      <span
        v-for="item in names"
        :key="item.name"
        :style="pos(item.point)"
        :class="['label', item.kind]"
      >
        <component
          :is="
            item.kind === 'park'
              ? Trees
              : item.kind === 'palace'
                ? Landmark
                : TrainFront
          "
          v-if="['station', 'park', 'palace'].includes(item.kind)"
          :size="14"
        />{{ item.name }}</span
      >
      <svg
        v-if="path"
        class="route"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <polyline :points="path" stroke="white" stroke-width="8" />
        <polyline
          :points="path"
          stroke="#285aef"
          stroke-width="4.5"
          stroke-dasharray="9 8"
        />
      </svg>
    </div>
    <button
      v-for="(p, i) in route"
      :key="p.id"
      :style="pos(dots[i]!)"
      class="pin"
      :class="{ chosen: selected === p.id }"
      :aria-label="i + 1 + '번 ' + p.name + ' 상세'"
      @click="emit('choose', p.id)"
    >
      <span>{{ i + 1 }}</span><b>{{ p.name }}</b>
    </button>
    <div class="tools" v-if="ready">
      <button aria-label="지도 확대" @click="map?.zoomIn()"><Plus /></button
      ><button aria-label="지도 축소" @click="map?.zoomOut()"><Minus /></button
      ><button aria-label="전체 경로 보기" @click="fit"><Scan /></button>
    </div>
    <button v-if="error" class="map-error" @click="load">
      <RotateCcw :size="14" />지도 다시 연결
    </button>
    <span v-else-if="!ready" class="map-error"
      ><MapPin :size="14" />지도 준비 중</span
    >
    <button class="credit" @click="emit('credits')">
      © OpenStreetMap · OpenFreeMap · 사진 출처
    </button>
  </section>
</template>
<style>
@import "maplibre-gl/dist/maplibre-gl.css";
.geo,
.map-frame,
.overlay,
.route {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
}
.geo {
  background: #e7edea;
  isolation: isolate;
}
.base {
  position: absolute;
  max-width: none;
}
.map-frame {
  opacity: 0;
}
.map-frame.ready {
  opacity: 1;
}
.overlay {
  pointer-events: none;
}
.route polyline {
  fill: none;
  stroke-linecap: round;
  stroke-linejoin: round;
  vector-effect: non-scaling-stroke;
}
.label {
  position: absolute;
  display: flex;
  align-items: center;
  gap: 3px;
  transform: translate(-50%, -50%);
  font-size: 12px;
  font-weight: 600;
  color: #566174;
  white-space: nowrap;
  text-shadow:
    1px 1px 2px white,
    -1px -1px 2px white,
    1px -1px 2px white,
    -1px 1px 2px white;
}
.area {
  font-size: 19px;
  letter-spacing: 2px;
  color: #80898e;
  font-weight: 700;
}
.park {
  color: #327b53;
}
.station {
  color: #657891;
}
.palace {
  color: #936f45;
}
.water {
  color: #2671a7;
}
.pin {
  position: absolute;
  transform: translate(-50%, -89%);
  background: transparent;
  width: 46px;
  height: 49px;
  padding: 0;
  display: grid;
  place-items: center;
  overflow: visible;
}
.pin:before {
  content: "";
  position: absolute;
  inset: 3px 3px 6px;
  transform: rotate(-45deg);
  border-radius: 50% 50% 50% 8px;
  background: var(--blue);
  border: 3px solid white;
  box-shadow: -2px 3px 8px #0f348342;
}
.pin:hover,
.pin:focus-visible,
.chosen {
  z-index: 2;
}
.pin:hover:before,
.chosen:before {
  background: #162b5a;
}
.pin span {
  position: relative;
  font-size: 18px;
  color: white;
  font-weight: 800;
  margin-bottom: 4px;
}
.pin b {
  position: absolute;
  top: 104%;
  white-space: nowrap;
  background: white;
  border-radius: 8px;
  box-shadow: 0 2px 7px #13254624;
  color: #182541;
  padding: 5px 9px;
  font-size: 14px;
}
.tools {
  position: absolute;
  right: 24px;
  top: 100px;
  background: white;
  display: grid;
  box-shadow: var(--shadow);
  border-radius: 12px;
  overflow: hidden;
}
.tools button {
  height: 43px;
  width: 43px;
  border-bottom: 1px solid #edf0f6;
  display: grid;
  place-items: center;
}
.tools button:hover {
  background: #eff4ff;
}
.tools button:focus-visible {
  outline-offset: -3px;
}
.credit,
.map-error {
  position: absolute;
  font-size: 11px;
  bottom: 0;
  right: 0;
  background: #fffffff0;
  padding: 4px 6px;
  color: #495569;
}
.map-error {
  bottom: 24px;
  left: 12px;
  right: auto;
  display: flex;
  gap: 6px;
  align-items: center;
  border-radius: 10px;
  padding: 9px;
}
@media (max-width: 760px) {
  .tools {
    right: 12px;
    top: 82px;
  }
  .tools button {
    width: 38px;
    height: 38px;
  }
  .pin b {
    font-size: 12px;
  }
  .area {
    font-size: 15px;
  }
  .map-error {
    top: 72px;
    bottom: auto;
  }
  .credit {
    font-size: 10px;
  }
}
</style>
