# myPlaces

싱가포르 음식점을 탐색하는 정적 지도입니다. 최신 사이트는 [Vercel](https://myplaces-map-baesamaith.vercel.app/)에서 제공합니다.

## 구성
- `index.html`: 메인 페이지, OCR 업로드 UI, Supabase 공용 저장 UI
- `style.css`: 지도/리스트/업로드 폼 스타일
- `app.js`: 지도 렌더링, OCR 흐름, geocoding, localStorage 저장, Supabase 공용 sync
- `parser.js`: OCR 텍스트에서 **가게명 / 주소 / 저장 이유**만 추리는 파싱 유틸
- `cloud-sync.js`: Supabase row 변환, 최신 수정본 병합, timestamp 정규화
- `config.js`: 브라우저에서 읽는 Supabase 공개 설정 파일
- `config.example.js`: Supabase 설정 예시
- `supabase/schema.sql`: `shared_places` 테이블 및 공용 RLS 정책
- `tests/*.test.js`: 파서/레이아웃/맵링크/수정/클라우드 동기화 테스트

## 기능
- 이미지 업로드 후 **Tesseract.js OCR** 실행
- OCR 텍스트에서 **가게명 / 주소 / 저장 이유** 추출
- geocoding 결과 후보를 지도에 미리보기
- 확인 후 브라우저 `localStorage`에 저장
- **Supabase 무료 플랜** 기반 공용 저장소
  - 여러 사람이 같은 목록을 함께 사용 가능
  - 로그인 없이 `shared_places` 테이블로 병합/업서트
  - 로컬 저장 + 공용 저장소를 `updatedAt` 기준으로 병합

## 실행
정적 파일 프로젝트라서 다음 중 하나로 확인하면 됩니다.

- 브라우저에서 바로 열기
- 또는 로컬 서버 실행
  - 예: `python3 -m http.server 8000`

## Supabase 설정

### 1) Supabase 프로젝트 생성
- [Supabase](https://supabase.com)에서 새 프로젝트 생성
- 무료 플랜으로 시작 가능

### 2) SQL Editor에서 스키마 실행
`supabase/schema.sql` 내용을 붙여 넣고 실행합니다.

### 3) 브라우저 공개 키 설정
두 가지 방식 중 하나를 쓰면 됩니다.

#### 방식 A) 로컬 개발 / 빠른 테스트
`config.example.js`를 참고해 `config.js`를 직접 채웁니다.

```js
window.MYPLACES_SUPABASE_CONFIG = {
  url: 'https://YOUR_PROJECT_REF.supabase.co',
  anonKey: 'YOUR_SUPABASE_ANON_KEY',
};
```

#### 방식 B) GitHub Pages 배포용 권장 방식
이 저장소에는 `.github/workflows/deploy-pages.yml`이 들어 있어서, GitHub Actions가 배포 시 `config.template.js`에서 `config.js`를 자동 생성합니다.

GitHub 저장소 **Settings → Secrets and variables → Actions → Variables** 에 아래 두 개를 추가하세요.
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`

### 4) 중요한 주의사항
- `anonKey`는 **브라우저에 공개되는 키**라서 정상입니다.
- 대신 **service_role key는 절대 넣으면 안 됩니다.**
- 배포 자동화를 써도 `SUPABASE_ANON_KEY`에는 anon key만 넣으세요.
- 현재 스키마는 **공용 목록**을 전제로 하므로, 링크를 아는 누구나 같은 목록을 보게 됩니다.

### 5) 동작 방식
- 기본: localStorage 저장 사용
- 공용 저장소 설정 후: 로컬 데이터와 Supabase `shared_places` 테이블을 병합
- 저장/수정 후: 공용 저장소에 다시 업서트

## 테스트
```bash
npm test
```

shadcn/ui 구성 요소나 스타일을 변경했다면 `npm ci && npm run build`로 `assets/shadcn-entry.js`와 `assets/shadcn.css`를 다시 생성합니다. 최신 Vercel 사이트는 이 빌드 결과를 사용합니다.

## 데이터 출처와 사용 방식

| 데이터 | 사용 기능 | 출처와 갱신 방식 |
| --- | --- | --- |
| [OneMap 경로 API](https://www.onemap.gov.sg/apidocs/routing) | 선택한 음식점까지의 도보·대중교통 경로와 환승 표시 | 싱가포르 토지청의 API. 사용자가 경로 보기를 누를 때 서버에서 조회 |
| [싱가포르 GTFS](https://github.com/Vorld/singapore-gtfs) | 환승을 포함한 예상 이동시간과 도달 영역 계산 | LTA 등 여러 출처를 조합한 **비공식** 공개 데이터. 2026-07-12 배포본으로 미리 계산하며 자동 갱신하지 않음. 출처별 조건은 [GTFS 고지](https://github.com/Vorld/singapore-gtfs/blob/main/NOTICE.md) 참고 |
| [OpenStreetMap](https://www.openstreetmap.org/copyright) | 지도 배경과 이동시간 계산용 보행망 | 기여자가 만드는 공개 지도, © OpenStreetMap contributors, [ODbL](https://opendatacommons.org/licenses/odbl/). 계산용 데이터는 내려받은 시점의 스냅샷 |
| [URA 2019 계획구역 경계](https://data.gov.sg/datasets/d_4765db0e87b9c86336792efe8a1f7a66/view) | 이동시간 격자에서 싱가포르 육지 범위 구분 | 싱가포르 도시재개발청의 공개 데이터. [가공된 GeoJSON](https://github.com/yapweijun1996/Singapore-3D-Map-Demo/blob/main/docs/DATA.md)을 사용하며 자동 갱신하지 않음 |

`data/transit-sg.json`에는 직통 검색용 버스 정류장·노선과 철도역 정보가 저장되어 있습니다. 이 파일의 상세 출처와 수집일은 저장소에 기록되어 있지 않아 확인이 필요합니다. 식당 목록은 교통 공공데이터와 별도이며, 현재 위치는 사용자가 허용한 경우 기기에서 제공됩니다.

직통 검색의 시간별 영역은 이 정류장·노선 자료와 약 500m 육지 격자를 사용해 브라우저에서 계산합니다. 도보 거리와 운행 시간의 단순 추정이며 환승이나 실시간 배차를 반영하지 않습니다. 환승 포함 필터의 사전 계산된 영역과 구분해 표시합니다.

## 환승 포함 이동시간 데이터

시간 필터는 약 500m 격자에 미리 계산한 도보·대중교통 시간을 사용합니다. 결과에는 환승이 포함되지만 실제 출발지와 목적지가 격자 중심으로 근사되므로 경계 부근에서는 실제 도달 가능한 장소도 제외될 수 있습니다. 싱가포르 현지 평일 오전 9시의 비공식 운행 모형 기준이며 실시간 지연과 운행 변경은 반영하지 않습니다. 계산할 수 없는 위치는 결과에서 제외됩니다. 앱은 필요한 출발지 격자 구간의 파일을 요청하므로 호스트가 대략적인 출발 지역을 알 수 있습니다.

계획구역 경계는 해안선의 정확한 표현을 보장하지 않으며, 비공식 GTFS 운행 모형은 실제 운행과 다를 수 있습니다.

### 식당 데이터 업데이트 후 검토한 내용

식당을 추가한 뒤에도 사용자의 현재 위치를 기준으로 **거리와 시간으로 식당을 찾고, 환승을 포함한 실제 이동경로를 표시**하는 것이 목표였다. 기존 직통 검색의 정류장 사이 선은 직선 연결이라 실제 도로·철도 경로를 나타내지 못했고, 직통만으로는 환승이 필요한 음식점을 찾기 어려웠다. [TravelTime.sg](https://www.traveltime.sg/)도 살펴보며 시간 기준 도달 영역을 검토했지만, 그 사이트의 구현을 복제한 것은 아니다.

다음 세 가지를 비교해 **미리 계산한 격자와 필요할 때의 API 조회를 함께 사용**하기로 했다.

| 방식 | 검토 내용 | 적용 결과 |
| --- | --- | --- |
| 매번 경로 API 호출 | 실제 출발지와 식당 좌표를 사용하지만, 모든 식당을 한 번에 거르면 요청 수와 응답 시간이 늘고 API 제한에 영향을 받는다. | 사용자가 식당의 실제 경로를 요청할 때 OneMap을 호출한다. |
| 데이터를 내려받아 미리 계산 | 필터를 빠르게 적용하고 새 식당도 기존 격자에 연결할 수 있지만, 데이터 갱신과 계산 비용이 들고 실제 위치·운행시간을 근사한다. | 거리 필터와 별도로, 환승 포함 이동시간·도달 영역에 사용한다. |
| 혼합 | 넓은 범위를 빠르게 탐색하고 선택한 식당의 상세 경로를 별도 조회한다. 두 결과의 기준과 시각이 달라 일치하지 않을 수 있다. | 현재 적용한 방식이다. |

### 격자를 선택한 이유와 실제 계산 방법

[r5py 이동시간 행렬 문서](https://r5py.readthedocs.io/stable/user-guide/user-manual/travel-time-matrices.html)는 연구 지역의 정규 격자 중심점을 출발지·목적지로 사용하는 방법을 설명한다. myPlaces의 격자는 이 일반적인 분석 방식을 참고해 직접 구성한 것으로, 정부 제공 격자나 특정 서비스의 격자를 그대로 가져온 것이 아니다. 약 500m는 계산량·저장량과 공간 해상도를 고려한 선택이며, 정확도가 보장되는 최적 크기로 검증된 값은 아니다.

1. 싱가포르 주변에 위도·경도 `0.0045°` 간격의 사각 격자 `67 × 101`개를 만든다. 한 변은 현지에서 약 500m다. [전체 격자와 오차드 예시 이미지](docs/reachability-grid.png)에서 배치를 볼 수 있다.
2. r5py가 OpenStreetMap 보행망과 비공식 GTFS를 읽어 각 출발 격자 중심에서 목적 격자 중심까지 도보·대중교통 이동시간을 계산한다. 환승이 포함되며, 입력은 싱가포르 시간 **2026-12-08 오전 9시**와 5분 출발 시간 창, 최대 필터 시간 90분이다. 결과는 분 단위로 반올림해 저장한다.
3. URA 계획구역 경계와 교차하는 칸을 표시 대상으로 삼는다. 경계와 칸이 교차하기만 해도 포함되므로 해안가의 칸은 바다에 걸칠 수 있다. 경계와 연결된 이동시간이 유효하다는 뜻은 아니다.
4. 결과는 `data/reachability/`에 출발 격자 50개 단위의 바이너리 136개와 `manifest.json`으로 저장한다. 크기는 약 44MiB이며 `255`는 계산 결과가 없음을 뜻한다. manifest에는 입력 데이터의 SHA-256도 기록한다.
5. 앱은 현재 위치 또는 선택한 출발지에 가장 가까운 격자와 해당 파일 하나를 찾는다. 식당 좌표도 가까운 격자에 대응시켜 선택한 시간 이내인 곳을 목록에 표시하고, 같은 기준으로 도달 가능 격자 영역을 지도에 그린다. 브라우저는 출발 격자 50개가 묶인 파일을 요청하므로 데이터 호스트가 대략적인 출발 지역을 알 수 있다.

새 식당은 유효한 좌표가 있으면 기존 격자를 사용하므로 식당이 추가될 때마다 전체 행렬을 다시 계산할 필요가 없다. 거리 필터는 실제 식당 좌표를 이용해 별도로 계산한다. **실제 경로 보기**를 누르면 선택한 출발지와 식당 좌표를 OneMap에 전달해 경로를 조회하며, 이때의 경로는 격자 추정시간과 다를 수 있다.

### 검증 결과와 알려진 한계

- 오차드 예시를 모바일·데스크톱에서 확인했으며, 출발지·시간 변경에 따라 목록과 영역이 바뀌는 것을 확인했다. 위치 권한 거부, 데이터 로드 실패, 검색 결과 없음도 확인했다.
- 오차드 출발 30분 경계 부근의 식당 8곳을 OneMap과 비교했을 때 분류가 7곳에서 같았고, 1곳은 격자 약 31분·OneMap 약 23.3분으로 실제 경로 조회상 30분 이내였지만 필터에서는 빠졌다. 이는 작은 표본 비교이며 전체 정확도를 나타내지 않는다.
- 격자 근사와 시간 반올림 때문에 기준 시간 부근에서 포함·제외가 달라질 수 있다. 실시간 지연, 주말 운행 및 이후 노선 변경은 미리 계산한 결과에 반영되지 않는다. GTFS는 공식 실시간 시간표가 아닌 평일 운행 모형이다.
- 데이터 범위 밖이거나 네트워크에 연결되지 않은 위치는 계산할 수 없다. 초기 286개 식당을 점검했을 때 276개는 격자 출발지 계산이 가능했고 10개는 범위 밖이었다. 이후 식당 추가·수정에 따라 이 숫자는 달라진다.
- 직통 검색의 기존 선은 정류장을 연결한 **추정 선**이다. OneMap 경로 보기에서만 요청한 실제 경로 좌표를 사용한다. `data/transit-sg.json`의 상세 출처와 갱신일은 아직 확인되지 않았다.
- 현재 자동화 테스트 외에 장기간의 시간대별 정확도, 실시간 운행 변동, 모든 싱가포르 위치에 대한 정확도는 검증하지 않았다. 데이터 갱신 시 원본 출처·조건·날짜를 확인하고 격자를 다시 생성해야 한다.

생성에는 Java 21, `uv`, OSM PBF, GTFS ZIP 및 경계 GeoJSON이 필요합니다. 먼저 작은 실험을 실행할 수 있습니다.

```bash
JAVA_HOME="$(/usr/libexec/java_home -v 21)" uv run scripts/reachability.py \
  --osm /path/to/Singapore.osm.pbf --gtfs /path/to/singapore-gtfs.zip \
  --lat 1.3048 --lng 103.8318 --departure 2026-12-08T09:00 \
  --output /tmp/myplaces-orchard.json
```

전체 데이터는 아래처럼 생성하고 검증·마스킹합니다. 입력 파일은 [BBBike 싱가포르 OSM 추출본](https://download.bbbike.org/osm/bbbike/Singapore/), 위 GTFS 배포본과 URA 기반 GeoJSON을 별도로 준비합니다. 생성에는 시간이 오래 걸리며 입력 파일의 출처와 유효기간을 확인해야 합니다. 출발 시각은 싱가포르 현지 시각입니다. 최종 출력 디렉터리는 새 경로여야 합니다.

```bash
JAVA_HOME="$(/usr/libexec/java_home -v 21)" uv run scripts/build-travel-time-grid.py \
  --osm /path/to/Singapore.osm.pbf --gtfs /path/to/singapore-gtfs.zip \
  --departure 2026-12-08T09:00 --batch-size 50 --output-dir /tmp/myplaces-grid
uv run scripts/finalize-travel-time-grid.py \
  --input-dir /tmp/myplaces-grid --boundary /path/to/sg-planning-areas.geojson \
  --output-dir /tmp/myplaces-ready
```

출력 파일을 검증한 뒤 `data/reachability/`를 교체한다. 기존 파일은 먼저 백업하고, 새 데이터가 실제 운행과 맞는지 대표 출발지와 음식점으로 다시 확인한다.

실제 경로 지도는 서버 측 OneMap 중계 서비스가 있을 때만 표시됩니다. 서비스는 `{ "origin": { "lat": ..., "lng": ... }, "destination": { "lat": ..., "lng": ... } }`를 POST로 받아 OneMap 대중교통 경로 응답을 반환해야 합니다. 주소는 로컬 `config.js`의 `window.MYPLACES_ROUTE_ENDPOINT` 또는 GitHub Actions 변수 `ROUTE_ENDPOINT`에 설정합니다. 토큰을 브라우저나 저장소에 넣지 말고, 서비스의 사용량 제한과 자동 토큰 갱신을 구성해야 합니다. 경로 요청 시 출발지와 목적지가 중계 서비스와 OneMap에 전달됩니다.

`route-service/api/route.mjs`는 Vercel Node.js 함수용 중계 구현입니다. 서버의 비밀 환경변수 `ONEMAP_EMAIL`과 `ONEMAP_PASSWORD`를 사용해 토큰을 갱신하며, 만료되는 `ONEMAP_TOKEN`도 사용할 수 있습니다. 운영 함수에는 IP당 분당 30회 제한이 적용되어 있습니다. CORS는 브라우저 접근 제한일 뿐 API 남용 방지가 아닙니다. 고정 토큰을 사용한다면 만료 전에 교체해야 합니다.

## 문법 체크
```bash
node --check app.js
node --check parser.js
node --check cloud-sync.js
node --check config.js
node --check config.example.js
```

## 배포

- `main`에는 최신 소스가 있습니다. Vercel의 최신 사이트는 현재 CLI로 배포하며, GitHub에 푸시해도 자동으로 갱신되지 않습니다.
- GitHub Pages는 `.github/workflows/deploy-pages.yml`에서 2026년 5월 21일 커밋 `40fa5c6`을 지정해 배포합니다. 최신 코드를 되돌리지 않고 기존 사이트만 해당 버전으로 유지합니다.
- 두 사이트의 브라우저 로컬 저장소는 주소별로 분리됩니다. 공용 Supabase 설정은 동일하지만, 한쪽 기기에만 저장된 장소는 다른 주소에 자동으로 나타나지 않을 수 있습니다.

GitHub Pages 배포 전에 확인할 것:
- `supabase/schema.sql` 실행 완료
- GitHub Actions Variables에 `SUPABASE_URL`, `SUPABASE_ANON_KEY` 추가
- 필요하면 GitHub Pages source를 **GitHub Actions** 로 전환

## 다음 단계 아이디어
- 저장된 장소 삭제
- 검색 / 태그 / 즐겨찾기
- 모바일 반응형 추가 다듬기
- 공용 목록 읽기 전용 / 편집 전용 모드 분리
