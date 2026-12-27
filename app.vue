<script setup lang="ts">
const {
  app: { baseURL },
} = useRuntimeConfig();
import {
  ArrowDown,
  ArrowUp,
  ArrowRight,
  CalendarDays,
  Check,
  ChevronRight,
  Clock3,
  Copy,
  Ellipsis,
  Footprints,
  GripVertical,
  List,
  Map as MapIcon,
  MapPin,
  Menu,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Share2,
  Trash2,
  Undo2,
  Wallet,
  X,
} from "@lucide/vue";

import { usePlanner } from "./stores/planner";
import {
  sample,
  place,
  move,
  valid,
  money,
  shortDate,
  stopFor,
  time,
  type Plan,
} from "./domain/trip";
const store = usePlanner();
const { plan, day, today, current, total } = storeToRefs(store);
const mode = ref<"list" | "map">("list");
const selected = ref<number>();
const dialog = ref<HTMLDialogElement>();
type Panel =
  | "search"
  | "place"
  | "share"
  | "trip"
  | "budget"
  | "credits"
  | "reset"
  | "discard";
const panel = ref<Panel | null>(null);
const message = ref(""),
  status = ref(""),
  warning = ref(""),
  isolated = ref(false),
  issue = ref("");
const draft = ref(sample()),
  target = ref(0),
  cost = ref(0),
  stay = ref(60),
  shareUrl = ref("");
let info: ReturnType<typeof setTimeout>;
onBeforeUnmount(() => clearTimeout(info));
const key = "tripcanvas:1";
// 주소 조각만 다른 링크를 같은 탭에 붙여 넣어도 사본으로 시작합니다.
function reloadLink() {
  location.reload();
}
onMounted(() => window.addEventListener("hashchange", reloadLink));
onBeforeUnmount(() => window.removeEventListener("hashchange", reloadLink));
const span = computed(() => {
  const last = shortDate(plan.value.start, plan.value.days.length - 1);
  return (
    plan.value.start.slice(0, 4) +
    "." +
    shortDate(plan.value.start, 0) +
    " – " +
    last
  );
});
const picked = computed(() =>
  selected.value === undefined ? null : place(selected.value),
);
const activeIndex = computed(() =>
  current.value.findIndex((s) => s.id === selected.value),
);
const setNote = (s: string) => {
  clearTimeout(info);
  message.value = s;
  info = setTimeout(() => (message.value = ""), 2700);
};
const save = () => {
  if (isolated.value) {
    status.value = "공유 사본";
    return;
  }
  try {
    localStorage.setItem(key, store.snapshot());
    status.value = "저장됨";
  } catch {
    status.value = "저장 실패";
    warning.value = "이 기기에 저장하지 못했습니다. 공유 링크로 보관해 주세요.";
  }
};
function shortcut(event: KeyboardEvent) {
  if (
    event.key === "/" &&
    !dialog.value?.open &&
    !event.ctrlKey &&
    !event.metaKey
  ) {
    event.preventDefault();
    open("search");
  }
}
onBeforeUnmount(() => window.removeEventListener("keydown", shortcut));
onMounted(() => {
  window.addEventListener("keydown", shortcut);
  const hash = location.hash;
  if (hash.startsWith("#plan=")) {
    if (store.restore(hash.slice(6))) {
      isolated.value = true;
      status.value = "공유 사본";
    } else warning.value = "일정 링크가 올바르지 않아 내 일정을 열었습니다.";
  }
  if (!isolated.value) {
    try {
      const saved = localStorage.getItem(key);
      if (saved && !store.restore(saved))
        warning.value = "저장된 일정이 손상되어 예시를 표시합니다.";
      status.value = saved && !warning.value ? "저장됨" : "예시 일정";
    } catch {
      status.value = "저장 실패";
      warning.value = "기기 저장소를 사용할 수 없습니다.";
    }
  }
  watch(() => store.snapshot(), save);
  performance.mark("trip-interactive");
});
function open(which: Panel) {
  issue.value = "";
  panel.value = which;
  if (which === "trip" || which === "budget")
    draft.value = JSON.parse(JSON.stringify(plan.value));
  if (which === "share")
    shareUrl.value =
      location.origin + location.pathname + "#plan=" + store.snapshot();
  nextTick(() => {
    if (!dialog.value?.open) dialog.value?.showModal();
    dialog.value?.scrollTo(0, 0);
    dialog.value?.querySelector<HTMLElement>("[data-first]")?.focus();
  });
}
function close() {
  dialog.value?.close();
  panel.value = null;
  selected.value = undefined;
}
function choose(id: number) {
  selected.value = id;
  target.value = day.value;
  const stop = current.value.find((s) => s.id === id) ?? stopFor(id);
  cost.value = stop.cost;
  stay.value = stop.stay;
  open("place");
}
function update(fn: (p: Plan) => void) {
  const next = JSON.parse(JSON.stringify(plan.value)) as Plan;
  fn(next);
  if (!valid(next)) {
    issue.value =
      "같은 날 방문지가 겹치거나 하루 일정이 자정을 넘습니다. 날짜나 체류 시간을 조정하세요.";
    return false;
  }
  store.commit(() => {
    plan.value = next;
    day.value = Math.min(day.value, next.days.length - 1);
  });
  return true;
}
function editStop() {
  if (!picked.value) return;
  const id = picked.value.id,
    idx = activeIndex.value;
  if (
    update((p) => {
      const d = p.days[day.value]!;
      if (idx >= 0) d.splice(idx, 1);
      const dest = p.days[target.value]!;
      dest.splice(
        idx >= 0 && target.value === day.value ? idx : dest.length,
        0,
        { id, stay: stay.value, cost: cost.value },
      );
    })
  ) {
    day.value = target.value;
    close();
    mode.value = "list";
    setNote(idx >= 0 ? "일정을 수정했습니다." : "일정에 추가했습니다.");
  }
}
function add(id: number) {
  if (update((p) => p.days[day.value]!.push(stopFor(id)))) {
    close();
    mode.value = "list";
    setNote(place(id).name + " 추가 완료");
  }
}
function removeStop() {
  const idx = activeIndex.value;
  if (idx < 0) return;
  store.commit(() => current.value.splice(idx, 1));
  close();
  setNote("방문지를 삭제했습니다.");
}
function settings(trim = false) {
  const value = draft.value;
  if (
    panel.value === "trip" &&
    !trim &&
    plan.value.days.slice(value.days.length).some((d) => d.length)
  ) {
    open("discard");
    return;
  }
  if (!valid(value)) {
    issue.value = "여행 이름과 날짜, 예산을 확인하세요.";
    return;
  }
  store.commit(() => {
    plan.value = JSON.parse(JSON.stringify(value));
    plan.value.title = plan.value.title.trim();
    day.value = Math.min(day.value, value.days.length - 1);
  });
  close();
  setNote("여행 정보를 저장했습니다.");
}
function duration(event: Event) {
  const n = Number((event.target as HTMLSelectElement).value);
  draft.value.days = Array.from(
    { length: n },
    (_, i) => draft.value.days[i] ?? plan.value.days[i] ?? [],
  );
}
function reset() {
  store.commit(() => {
    plan.value = sample();
    day.value = 0;
  });
  close();
  setNote("예시 일정으로 복원했습니다.");
}
function importCopy() {
  try {
    localStorage.setItem(key, store.snapshot());
  } catch {
    issue.value = "사본을 저장할 수 없습니다. 공유 주소를 보관해 주세요.";
    return;
  }
  isolated.value = false;
  history.replaceState(history.state, "", location.pathname);
  status.value = "저장됨";
  close();
  setNote("내 일정에 반영했습니다.");
}
async function copy() {
  try {
    await navigator.clipboard.writeText(shareUrl.value);
    issue.value = "";
    setNote("공유 링크를 복사했습니다.");
    close();
  } catch {
    dialog.value?.querySelector("input")?.select();
    issue.value =
      "자동 복사를 사용할 수 없습니다. 선택한 주소를 직접 복사해 주세요.";
  }
}
const drag = ref<number>(),
  over = ref<number>();
function reorder(from: number, to: number, other = day.value) {
  if (from === to && day.value === other) return;
  let ok = false;
  store.commit(() => {
    ok = move(plan.value, day.value, from, other, to);
  });
  if (ok) {
    day.value = other;
    setNote(Math.min(to + 1, current.value.length) + "번째로 이동했습니다.");
  } else setNote("중복 장소 또는 자정 초과로 이동할 수 없습니다.");
}
function drop(to: number, other = day.value) {
  if (drag.value !== undefined) reorder(drag.value, to, other);
  drag.value = over.value = undefined;
}

const scrollDay = ref<HTMLDivElement>();
watch(day, async () => {
  await nextTick();
  scrollDay.value?.scrollTo(0, 0);
  document
    .querySelector(".tabs [aria-pressed=true]")
    ?.scrollIntoView({ block: "nearest", inline: "nearest" });
});
</script>
<template>
  <div class="shell">
    <header class="top">
      <div class="brand">
        <img
          :src="baseURL + 'mark.svg'"
          alt=""
          width="35"
          height="35"
        />TripCanvas
      </div>
      <div class="trip-title">
        <h1>{{ plan.title }}</h1>
        <button class="icon" aria-label="여행 정보 변경" @click="open('trip')">
          <Pencil :size="16" /></button
        ><span><CalendarDays :size="16" />{{ span }}</span>
      </div>
      <div class="actions">
        <span class="saved" role="status"
          ><Check v-if="status === '저장됨'" :size="14" />{{ status }}</span
        ><button
          class="icon"
          :disabled="!store.history.length"
          title="실행 취소"
          aria-label="실행 취소"
          @click="store.undo()"
        >
          <Undo2 :size="19" /></button
        ><button
          aria-label="일정 공유하기"
          class="primary share"
          @click="open('share')"
        >
          <Share2 :size="17" />공유<span>하기</span></button
        ><button
          class="icon menu"
          title="여행 설정"
          aria-label="여행 설정"
          @click="open('trip')"
        >
          <Menu :size="21" />
        </button>
      </div>
    </header>
    <div v-if="warning || isolated" class="notice">
      {{
        warning ||
        "링크로 열린 사본입니다. 편집해도 기존 일정은 바뀌지 않습니다."
      }}<button v-if="isolated" @click="open('share')">내 일정에 저장</button
      ><button v-else @click="warning = ''">닫기</button>
    </div>
    <main :class="mode">
      <aside aria-label="날짜별 일정">
        <div class="intro">
          <div class="line">
            <h2>여행 일정</h2>
            <button class="add" @click="open('search')">
              <Plus :size="17" />장소 추가
            </button>
          </div>
          <div class="mobile-trip">
            <button @click="open('trip')">
              {{ plan.title }} <Pencil :size="13" /></button
            >{{ span }}
          </div>
          <div class="tabs" role="group" aria-label="여행 날짜">
            <button
              v-for="(stops, i) in plan.days"
              :key="i"
              :aria-pressed="i === day"
              @click="day = i"
              @dragover.prevent
              @drop.prevent="drop(stops.length, i)"
            >
              <b>Day {{ i + 1 }}</b
              ><span>{{ shortDate(plan.start, i) }}</span>
            </button>
          </div>
        </div>
        <div class="stats" title="직선거리와 시속 4km 기준으로 계산한 예상치">
          <b>{{ today.rows.length }}개 장소</b><span /><Footprints
            :size="16"
          />{{ today.km.toFixed(1) }} km<span /><Clock3 :size="15" />도보 약
          {{ today.walk }}분
        </div>
        <div class="scroll" ref="scrollDay">
          <ol v-if="current.length" class="stops">
            <li
              v-for="(s, i) in today.rows"
              :key="s.id"
              :class="{ over: over === i, drag: drag === i }"
              @dragover.prevent="over = i"
              @drop.prevent="drop(i)"
            >
              <div v-if="i" class="leg">
                <Footprints :size="14" />{{ s.leg.toFixed(1) }} km · 도보
                {{ s.travel }}분
              </div>
              <div class="stop">
                <button
                  class="handle"
                  :aria-label="
                    s.p.name + ' 순서 변경. 위아래 화살표 또는 눌러서 편집'
                  "
                  draggable="true"
                  @dragstart="
                    drag = i;
                    $event.dataTransfer?.setData('text/plain', String(i));
                  "
                  @dragend="drag = over = undefined"
                  @keydown.up.prevent="i && reorder(i, i - 1)"
                  @keydown.down.prevent="
                    i + 1 < current.length && reorder(i, i + 1)
                  "
                  @click="choose(s.id)"
                >
                  <GripVertical :size="17" />
                </button>
                <span class="count">{{ i + 1 }}</span>
                <button class="stopdata" @click="choose(s.id)">
                  <img
                    :src="baseURL + 'places/' + s.id + '.jpg'"
                    alt=""
                    width="84"
                    height="78"
                    :draggable="false"
                  />
                  <span class="desc"
                    ><span class="hours"
                      >{{ time(s.at) }} – {{ time(s.at + s.stay) }}</span
                    ><strong>{{ s.p.name }}</strong
                    ><span class="sub"
                      >{{ s.p.type }}<i />{{
                        s.cost ? money(s.cost) : "무료"
                      }}</span
                    ></span
                  >
                </button>
                <button
                  class="icon more"
                  :aria-label="s.p.name + ' 일정 편집'"
                  @click="choose(s.id)"
                >
                  <Ellipsis :size="21" />
                </button>
              </div>
            </li>
          </ol>
          <div v-else class="empty"><MapPin />방문할 장소를 추가해 보세요.</div>
          <button class="another" @click="open('search')">
            <Plus :size="17" />장소 추가
          </button>
          <p class="help">
            직선거리와 시속 4km 기준 예상치입니다. 실제 경로와 다를 수 있습니다.
          </p>
        </div>
        <button class="budget" @click="open('budget')">
          <span class="wallet"><Wallet :size="21" /></span
          ><span>오늘의 예상 경비</span><b>{{ money(today.cost) }}</b
          ><ChevronRight :size="18" />
        </button>
      </aside>
      <section class="mapwrap" aria-label="여행 지도와 장소 검색">
        <RouteMap
          :ids="current.map((s) => s.id)"
          :selected="selected"
          @choose="choose"
          @credits="open('credits')"
        />
        <button class="find" @click="open('search')">
          <Search :size="20" />장소명, 지역으로 검색<kbd>/</kbd>
        </button>
        <button class="amount" @click="open('budget')">
          <Wallet :size="18" />전체 경비 <b>{{ money(total) }}</b><ChevronRight
            :size="16"
          />
        </button>
      </section>
      <button class="switch" @click="mode = mode === 'list' ? 'map' : 'list'">
        <component :is="mode === 'list' ? MapIcon : List" :size="17" />{{
          mode === "list" ? "지도 보기" : "일정 보기"
        }}
      </button>
    </main>
    <div role="status" class="toast" v-show="message">{{ message }}</div>
    <dialog
      ref="dialog"
      aria-labelledby="modal-heading"
      @cancel.prevent="close"
      @click.self="close"
    >
      <section class="modal">
        <button class="icon exit" aria-label="닫기" @click="close">
          <X :size="20" />
        </button>
        <PlaceSearch
          v-if="panel === 'search'"
          :day="day"
          :current="current"
          @choose="choose"
          @add="add"
        />
        <template v-else-if="panel === 'place' && picked">
          <h2 id="modal-heading">{{ picked.name }}</h2>
          <p>{{ picked.area }} · {{ picked.type }}</p>
          <img
            class="hero"
            :src="baseURL + 'places/' + picked.id + '.jpg'"
            alt=""
          />
          <p>{{ picked.tip }}</p>
          <form @submit.prevent="editStop">
            <label
              >방문 날짜<select v-model="target">
                <option v-for="(_, i) in plan.days" :key="i" :value="i">
                  Day {{ i + 1 }} · {{ shortDate(plan.start, i) }}
                </option>
              </select></label
            >
            <div class="pair">
              <label
                >체류 시간 (분)<input
                  v-model.number="stay"
                  required
                  type="number"
                  min="5"
                  max="480" /></label
              ><label
                >예상 경비 (원)<input
                  v-model.number="cost"
                  required
                  type="number"
                  min="0"
                  max="9999999"
              /></label>
            </div>
            <div v-if="activeIndex >= 0" class="order">
              <button
                type="button"
                :disabled="!activeIndex"
                @click="
                  reorder(activeIndex, activeIndex - 1);
                  close();
                "
              >
                <ArrowUp :size="16" />위로</button
              ><button
                type="button"
                :disabled="activeIndex === current.length - 1"
                @click="
                  reorder(activeIndex, activeIndex + 1);
                  close();
                "
              >
                <ArrowDown :size="16" />아래로
              </button>
              <button type="button" @click="removeStop">
                <Trash2 :size="16" />삭제
              </button>
            </div>
            <button class="primary wide">
              {{ activeIndex >= 0 ? "변경 저장" : "일정에 추가" }}
            </button>
          </form></template
        >
        <template v-else-if="panel === 'trip'">
          <h2 id="modal-heading">여행 설정</h2>
          <form @submit.prevent="settings()">
            <label
              >여행 이름<input
                v-model="draft.title"
                maxlength="32"
                required
                pattern=".*\S.*"
                data-first
            /></label>
            <div class="pair">
              <label
                >출발일<input
                  type="date"
                  v-model="draft.start"
                  min="2000-01-01"
                  max="2099-12-31"
                  required /></label
              ><label
                >여행 기간<select :value="draft.days.length" @change="duration">
                  <option v-for="n in 7" :key="n" :value="n">{{ n }}일</option>
                </select></label
              >
            </div>
            <button class="primary wide">여행 정보 저장</button>
          </form>
          <button class="sub-action" @click="open('reset')">
            <RotateCcw :size="16" />예시 일정으로 초기화
          </button>
          <button class="sub-action" @click="open('credits')">
            데이터와 사진 출처 <ArrowRight :size="15" />
          </button>
        </template>
        <template v-else-if="panel === 'budget'">
          <h2 id="modal-heading">여행 경비</h2>
          <p>
            장소별 예상 금액을 합산합니다. 실제 판매 가격과 다를 수 있습니다.
          </p>
          <form @submit.prevent="settings()">
            <label
              >전체 예산 (원)<input
                data-first
                v-model.number="draft.budget"
                min="0"
                max="99999999"
                type="number"
                required
            /></label>
            <div
              v-for="(sum, i) in store.totals"
              :key="i"
              class="line breakdown"
            >
              Day {{ i + 1 }} · {{ shortDate(plan.start, i)
              }}<b>{{ money(sum.cost) }}</b>
            </div>
            <div class="line sum">
              전체 예상 경비<b>{{ money(total) }}</b>
            </div>
            <p :class="{ bad: draft.budget < total }">
              {{ draft.budget < total ? "예산 초과" : "남은 예산" }}
              {{ money(Math.abs(draft.budget - total)) }}
            </p>
            <button class="primary wide">예산 저장</button>
          </form>
        </template>
        <template v-else-if="panel === 'share'">
          <h2 id="modal-heading">일정 공유</h2>
          <p>
            현재 일정과 예상 경비가 링크에 포함됩니다. 링크를 받은 사람은 사본을
            편집할 수 있습니다. 이후 변경 내용은 동기화되지 않습니다.
          </p>
          <label
            >공유 주소<input
              readonly
              :value="shareUrl"
              @focus="($event.target as HTMLInputElement).select()"
          /></label>
          <button class="primary wide" @click="copy">
            <Copy :size="17" />링크 복사
          </button>
          <template v-if="isolated"
            ><p>
              사본을 내 일정에 저장하면 이 브라우저의 기존 일정을 덮어씁니다.
            </p>
            <button class="sub-action" @click="importCopy">
              기존 일정을 사본으로 교체
            </button></template
          >
        </template>
        <template v-else-if="panel === 'credits'"
          ><h2 id="modal-heading">데이터와 사진 출처</h2>
          <CreditsList
        /></template>
        <template v-else-if="panel"
          ><h2 id="modal-heading">
            {{
              panel === "reset"
                ? "예시 일정으로 초기화할까요?"
                : "여행 기간을 줄일까요?"
            }}
          </h2>
          <p>
            {{
              panel === "reset"
                ? "현재 계획을 서울 3일 예시로 바꿉니다."
                : "제외되는 날짜의 방문지와 경비가 삭제됩니다."
            }}
            상단의 실행 취소로 복구할 수 있습니다.
          </p>
          <button
            class="primary wide"
            @click="panel === 'reset' ? reset() : settings(true)"
          >
            확인
          </button></template
        >
        <p class="bad" v-if="issue" role="alert">{{ issue }}</p>
      </section>
    </dialog>
  </div>
</template>
