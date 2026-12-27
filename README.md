# TripCanvas

[서울 여행 일정 데모](https://starzzangna.github.io/trip-canvas/) · [검증 및 배포 기록](https://github.com/starzzangna/trip-canvas/actions/workflows/pages.yml)

서울 도심에서 하루에 어디를 어떤 순서로 방문할지 정하고 비용을 비교하는 여행 일정 편집기입니다. 기본 3일 일정에서 첫날 장소를 옮겨 보세요. 지도 번호와 방문 시간, 도보 거리, 경비가 같은 계획에서 다시 계산됩니다.

![서울 일정과 지도](docs/desktop.png)

## 실행

Node.js 24.24와 pnpm 11.25, Google Chrome에서 검증했습니다. 외부 API 키와 회원가입은 필요하지 않습니다.

```powershell
pnpm install --frozen-lockfile
pnpm dev
```

개발 주소는 http://127.0.0.1:4188 입니다. 프로덕션 서버는 다음과 같이 실행합니다.

```powershell
pnpm build
$env:HOST='127.0.0.1'
$env:PORT='4188'
pnpm start
```

## 직접 확인하는 순서

1. **장소 검색**에서 DDP를 검색해 첫날에 추가합니다. 같은 날짜에 이미 포함된 장소는 다시 추가할 수 없습니다.
2. **일정 변경**은 왼쪽 손잡이를 다른 장소나 날짜 버튼으로 드래그합니다. 손잡이에 초점을 두고 위아래 화살표를 누르거나, 상세에서 위로·아래로 또는 방문 날짜를 선택해도 됩니다.
3. **경비 확인**은 방문지를 눌러 체류 시간과 예상 경비를 수정한 뒤 하단에서 하루별 합계와 남은 예산을 확인합니다.
4. **공유**에서 링크를 복사해 새 탭에서 엽니다. 새 탭의 방문지를 지운 뒤 기존 일정이 유지되는지 확인합니다. 주소의 일정 정보는 암호화되지 않습니다.
5. **모바일**에서는 하단 지도 보기로 전환합니다. 마커 번호로 방문지를 편집하고 전체 경로 보기로 이동 범위를 되돌릴 수 있습니다.
6. **복구**는 상단 실행 취소로 최근 편집 최대 20개를 되돌립니다. 새로고침하면 현재 일정만 유지됩니다. 검색 단축키는 / 이며 대화상자는 Esc로 닫습니다.

## 기술 설계와 검증

[설계 결정과 한계](docs/architecture.md) · [측정 결과와 검증 조건](docs/performance.md) · [모바일 화면](docs/mobile.png)

- Vue 3, Nuxt 4.7.1 SSR, TypeScript, Pinia, Vue Query, MapLibre GL JS를 사용합니다.
- `domain/trip.ts`는 일정 계산과 검증, 공유 직렬화를 담당합니다. `stores/planner.ts`는 현재 계획과 실행 취소를 관리합니다.
- `components/PlaceSearch.vue`와 `server/api/places.get.ts`가 검색 요청과 캐시를 관리합니다. `components/RouteMap.vue`는 지도 생명주기와 좌표 투영을 담당합니다.
- `pnpm verify`는 ESLint, 타입 검사, 단위 테스트, 프로덕션 빌드와 Chrome 브라우저 테스트를 실행합니다. 브라우저 테스트는 4191번 포트를 사용합니다.

## 공개 데모와 자동 배포

GitHub Pages는 빌드 시 생성한 HTML을 제공합니다. 공개 데모는 서울 10곳을 브라우저에서 검색하고 서버 실행 시에는 같은 검색 함수를 Nitro API에서 사용합니다. 마커와 일정 계산, 공유 복원은 두 환경에서 동일합니다. 현재 일정은 기기에 저장되며 공유 주소에 경비와 일정이 담깁니다.

main 브랜치에 push하면 GitHub Actions가 서버용 검증과 Pages용 브라우저 검증을 차례로 실행합니다. 두 검사를 모두 통과한 .output/public 폴더만 배포합니다. 외부 API 비용이나 별도 데이터베이스가 필요하지 않습니다.

```powershell
pnpm build:pages
pnpm test:pages
node scripts/preview.mjs
```

정적 미리보기 주소는 http://127.0.0.1:4194/trip-canvas/ 입니다. build:pages 스크립트는 자식 프로세스에만 TRIP_PAGES=1을 설정합니다. 정적 빌드 후 서버를 사용하려면 pnpm build를 다시 실행합니다.

## 성능 비교 재현

```powershell
pnpm build
$env:TRIP_BENCH_CSR='1'
try { pnpm build } finally { Remove-Item Env:TRIP_BENCH_CSR }
pnpm bench
```

TRIP_BENCH_CSR은 비교 빌드 전용입니다. 기본 빌드는 .output에, 비교 빌드는 .tmp/csr에 생성됩니다. 벤치마크는 로컬 포트 4192와 4193을 사용하고 docs 폴더의 측정 기록과 화면 캡처를 갱신합니다.

## 데이터와 이용 조건

서울 10곳을 대상으로 하는 개인 프로젝트입니다. 시간·비용은 예시이며, 도보 시간은 실제 길찾기 결과와 다릅니다. 일반 일정은 이 브라우저에만 저장합니다. 로컬 링크는 동일한 PC와 서버에서만 열립니다.

지도는 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) 자료를 [OpenFreeMap](https://openfreemap.org/)과 [OpenMapTiles](https://openmaptiles.org/)를 통해 받아 서울 도심의 도로·지형·하천을 렌더링했습니다. 지도 이미지는 포함되어 있어 개발·빌드 시 재생성이 필요하지 않습니다. 선택적으로 Python 3.12, mapbox-vector-tile, curl이 있는 환경에서 .tmp 폴더를 만든 뒤 `python scripts/map.py`로 다시 만들 수 있습니다. 원본 타일 버전의 보존 기간에 따라 재수집이 제한될 수 있습니다.

사진은 Wikimedia Commons 축소본입니다. 각 원 저작자와 라이선스 및 링크는 [출처 목록](components/CreditsList.vue)과 앱의 여행 설정에서 확인할 수 있습니다. Pretendard는 SIL Open Font License를 따릅니다. 사진과 지도는 각 원자료의 이용 조건을 따릅니다.
