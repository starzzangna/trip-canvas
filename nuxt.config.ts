const pages = process.env.TRIP_PAGES === "1";
const baseURL = pages ? "/trip-canvas/" : "/";
export default defineNuxtConfig({
  srcDir: ".",
  runtimeConfig: { public: { staticDemo: pages } },
  compatibilityDate: "2025-07-15",
  ssr: process.env.TRIP_BENCH_CSR !== "1",
  ...(process.env.TRIP_BENCH_CSR === "1"
    ? { nitro: { output: { dir: ".tmp/csr" } } }
    : {}),
  devtools: { enabled: false },
  telemetry: false,
  // 정적 페이지는 한 번의 빌드에서만 캐시를 사용합니다.
  ...(pages
    ? {
        nitro: { storage: { "internal:nuxt:prerender": { driver: "memory" } } },
      }
    : {}),
  hooks: {
    "vite:extendConfig"(config) {
      // Nuxt 4.7이 생성한 이전 CSS 소스맵 옵션을 Vite 8 형식으로 변환합니다.
      if (config.css?.devSourcemap !== undefined) {
        const { devSourcemap, ...css } = config.css;
        const prev = config.dev?.sourcemap;
        const sourcemap =
          typeof prev === "boolean" ? prev : { css: devSourcemap, ...prev };
        Object.assign(config, { css, dev: { ...config.dev, sourcemap } });
      }
    },
    "build:manifest"(manifest) {
      // 모바일에서 지도 탭을 열기 전에 Nuxt가 지도 청크를 미리 요청하지 않도록 합니다.
      for (const item of Object.values(manifest)) {
        if (item.name === "maplibre-gl") {
          item.prefetch = false;
          item.preload = false;
        }
        if (item.isEntry)
          item.dynamicImports = item.dynamicImports?.filter(
            (id) => manifest[id]?.name !== "maplibre-gl",
          );
      }
    },
  },
  modules: ["@pinia/nuxt"],
  css: [
    "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css",
    "~/assets/main.css",
  ],
  app: {
    baseURL,
    head: {
      htmlAttrs: { lang: "ko" },
      title: "TripCanvas · 서울 여행 플래너",
      meta: [
        {
          name: "description",
          content:
            "서울의 여행지를 찾아 날짜별 동선을 편집하고 예상 도보 거리와 여행 경비를 계산해 일정을 공유하세요.",
        },
        { property: "og:title", content: "TripCanvas | 서울 여행 일정 만들기" },
      ],
      link: [{ rel: "icon", href: baseURL + "mark.svg" }],
    },
  },
  typescript: { strict: true },
  vite: { build: { chunkSizeWarningLimit: 1200 } },
});
