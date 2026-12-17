# 05. Vanilla 지도검색과 관심 물건

지도를 움직이면 이전 요청을 취소하고 새 범위를 조회해 마커와 건물 목록을 갱신합니다.

**바로가기**

- [리뷰 순서](#프론트엔드-소스코드-리뷰-권장-순서)
- [초기화](#1-지도검색-초기화와-이벤트-연결)
- [지도 조작](#2-지도-조작과-완료-이벤트)
- [예약·취소](#3-조회-예약과-취소-상태)
- [범위 조회](#4-범위-조회와-응답-반영)
- [검색·선택](#5-소재지-검색과-마커-및-카드-선택)
- [목록](#6-화면-갱신과-목록-스크롤)
- [관심](#7-지도-결과에-관심-상태-반영)
- [동작 확인](#동작-확인)
- [건물 키와 조회 범위](#부동산-식별자와-지도-영역)
- [지도 SDK 전환](#지도-sdk-전환)

## 프론트엔드 소스코드 리뷰 권장 순서

1. **지도를 엽니다.** [지도 페이지](../public/index.php#L22)가 광화문역을 중심으로 지도를 띄우고 첫 범위를 조회합니다.
2. **지도를 옮깁니다.** 새 경계를 `GET /realEstate/search`로 보내고 최신 결과로 마커와 카드를 그립니다.
3. **건물을 선택합니다.** 마커와 카드는 같은 건물 키 `idx`로 상세를 열고, 로그인한 회원은 별을 눌러 관심 상태를 바꿉니다.

표는 **파일을 읽는 순서**입니다. 아래 본문은 **화면에서 이벤트가 발생하는 순서**에 따라 설명합니다.

| 리뷰 순서 | 먼저 열 파일 | 확인할 동작 |
| --- | --- | --- |
| 1. [초기화](#1-지도검색-초기화와-이벤트-연결) | [map-search.js](../public/assets/map/map-search.js) | `startMapPage()`가 지도와 검색·목록·상세 이벤트를 연결합니다. |
| 2. [지도 SDK](#공급자와-자산-로딩) | [map-provider.js](../public/assets/map/map-provider.js#L16) · [Leaflet](../public/assets/map/leaflet/leaflet-map-adapter.js) · [카카오](../public/assets/map/kakao/kakao-map-adapter.js) | `createMapProvider()`가 어댑터를 만들고 `getViewport()`가 경계와 조회 단계를 반환합니다. |
| 3. [범위 조회](#4-범위-조회와-응답-반영) | [viewport-search.js](../public/assets/map/viewport-search.js) | `schedule(true)` → `load(true)`에서 [이전 요청 취소](#비동기-통신과-경쟁-상태-방어)와 결과 재사용 조건을 확인합니다. |
| 4. [소재지 검색](#5-소재지-검색과-마커-및-카드-선택) | [property-search-controller.js](../public/assets/map/property-search-controller.js) | `submit()`이 첫 일치 위치로 이동하고 `handleViewportResults()`가 건물을 다시 선택합니다. |
| 5. [마커·목록·상세](#6-화면-갱신과-목록-스크롤) | [property-marker-view.js](../public/assets/map/property-marker-view.js#L5) · [property-list-controller.js](../public/assets/map/property-list-controller.js#L12) · [property-detail-controller.js](../public/assets/map/property-detail-controller.js#L11) | [클러스터](../public/assets/map/map-search.js)는 확대하거나 목록을 열고, 단독 마커와 카드는 [상세](#물건-상세-조회)를 엽니다. |
| 6. [자동완성](#자동완성-후보-선택)·[관심](#7-지도-결과에-관심-상태-반영) | [keyword-suggestions.js](../public/assets/map/keyword-suggestions.js#L103) · [map-search.js](../public/assets/map/map-search.js) | 추천 후보를 고르면 소재지 필터를 해제합니다. 별을 누르면 `applyFavoriteChange()`가 저장 결과를 반영합니다. |
| 7. [API 통신](#비동기-통신과-경쟁-상태-방어) | [map-api.js](../public/assets/map/map-api.js#L11) | `request()`가 취소 신호를 `fetch()`에 전달하고 HTTP 상태와 JSON의 `success`를 검사합니다. |

## 1. 지도검색 초기화와 이벤트 연결

광화문역에서 지도가 준비되면 `viewport.load()`가 첫 조회를 시작합니다. 기본 Leaflet은 줌 17에서 `whenReady`로, 카카오는 레벨 2에서 지도 이벤트를 연결한 뒤 준비 완료를 알립니다. [지도 시작](../public/assets/map/map-search.js) · [공급자 선택](../public/assets/map/map-provider.js#L16) · [Leaflet 초기화](../public/assets/map/leaflet/leaflet-provider.js#L12) · [카카오 초기화](../public/assets/map/kakao/kakao-provider.js#L10)

<details>
<summary>지도 초기화 순서와 로딩 실패 처리</summary>

```text
public/index.php → public/assets/map/map-search.js → startMapPage()
├─ 로그아웃 버튼이 있으면 먼저 연결
├─ Handlebars·jQuery·Bootstrap 중 하나라도 누락
│  └─ 화면에 필요한 파일을 불러오지 못했다는 안내 → 지도 초기화 종료
└─ 의존성 준비 완료
   ├─ 상세 컨트롤러 생성 → PropertyDetailView에 관심 버튼과 모달 닫기 연결
   ├─ map-provider.js → 선택한 공급자 모듈 로드 → SDK 초기화 → 지도·클러스터 어댑터 생성
   ├─ 목록 컨트롤러 생성 → 클러스터 클릭과 건물·지역 마커 선택 이벤트 연결
   ├─ 검색 컨트롤러 생성 → 마커 갱신과 목록 표시 함수 전달
   ├─ 광화문역에서 지도 시작
   │  └─ SDK 지도 준비 → 지도 이벤트 연결 → viewport.load() 즉시 호출
   ├─ 위 초기화 중 오류 → 지도를 불러오지 못했다는 안내 → 종료
   └─ 초기화 성공 → 검색 폼과 자동완성, 카드([data-property-id]), +/−, 관심 필터 연결
```

</details>

`public/assets/map/`의 공통 코드가 `leaflet/` 또는 `kakao/`의 어댑터를 사용합니다. 새 공급자는 `createProvider()`를 내보내고 `map-provider.js`에 모듈을 등록합니다. SDK와 스타일시트는 `map-asset-loader.js`로 불러옵니다. [공급자 구조와 전환 절차](#공급자와-자산-로딩)

- `getViewport()`는 북·동·남·서 경계, `zoomKey`와 `areaCategory`를 반환합니다. 지역은 `sido`, `gungu`, `umd`로 구분하고 개별 건물은 `null`을 씁니다.
- `moveTo()`는 좌표와 선택적인 조회 단계를 받습니다. 단계를 생략하면 현재 줌을 유지합니다.
- 지도 어댑터는 마커와 제목 팝업을 관리하고 목록을 열 배율을 판정합니다. 클러스터 어댑터는 중심과 건물 키를 `{ center, idxs }`로 전달합니다.
- [PropertyMarkerView](../public/assets/map/property-marker-view.js#L5)는 `addMarker()`로 마커를 다시 만들고 클러스터를 교체합니다. [인스턴스 연결](../public/assets/map/map-search.js) · [마커 생성](../public/assets/map/property-marker-view.js#L36)

## 2. 지도 조작과 완료 이벤트

### 물건 범위 조회 조건

| 동작 | 조회 방식 |
| --- | --- |
| 지도 초기화 완료 | 즉시 전체 범위를 한 번 조회 |
| 드래그 종료 | 같은 줌과 집계 단계에서 이전 성공 범위를 제외한 증분 조회. Leaflet은 드래그 직후 관성 이동 종료까지 기다림 |
| 검색 추천 또는 검색 결과 선택으로 중심 좌표 변경 | 전체 범위 조회. 같은 좌표 재선택은 생략 |
| 실제 줌 변경 완료 | Leaflet의 `zoomend`, 카카오의 `zoom_changed`에서 이전 배율과 비교해 전체 범위 조회 |
| 브라우저 크기 변경 | `window`의 `resize` 이벤트에서 내부 너비 또는 높이가 달라지면 새 지도 범위 전체를 조회 |

[지도 초기화 함수](../public/assets/map/map-search.js)에서 브라우저 크기 변경을 감지합니다. 드래그·줌·검색 이동과 같은 타이머를 사용해 마지막 변경 250ms 후의 지도 경계로 검색합니다. 창 크기를 바꾼 뒤에는 이전 경계(`bf_*`)를 전송하지 않습니다.

지도 SDK의 `idle`과 `resize`, 타일 로딩, 일반 중심 이동은 조회 조건에서 제외합니다. 검색어 입력 추천과 상세 조회는 별도 API입니다.

## 3. 조회 예약과 취소 상태

드래그를 시작하면 이전 요청과 예약을 취소합니다. 드래그 종료와 줌 변경 및 검색 위치 변경은 각 SDK의 이벤트와 검색 함수에서 구분합니다.

증분 조회는 새 응답이 올 때까지 기존 화면을 유지합니다. 전체 조회는 `load()`에서 마커와 카드를 비웁니다. 건물에서 지역 집계로 전환하면 `schedule()`에서 즉시 비웁니다. [조회 상태](../public/assets/map/viewport-search.js) · [조회 취소](../public/assets/map/viewport-search.js) · [조회 예약](../public/assets/map/viewport-search.js) · [클러스터 해제](../public/assets/map/property-list-controller.js#L16)

<details>
<summary>모듈별 상태와 조회 취소·예약 순서</summary>

| 관리 모듈 | 상태 | 역할 |
| --- | --- | --- |
| `viewport-search.js` | `timer`, `pending` | 250ms 조회 예약과 새 범위 결과 대기 여부 |
| `viewport-search.js` | `activeLookup` | 범위와 후속 목록 요청을 함께 취소할 `AbortController`와 조회 중 확정된 관심 변경 기록 |
| `viewport-search.js` | `coveredResults`, `currentResults` | 증분 조회에 재사용할 마지막 성공 결과와 화면에 적용할 원본 결과. 조회 성공 시 같은 객체를 참조 |
| `property-search-controller.js` | `term`, `waitingForResults`, `targetIdx` | 정규화한 검색어, 최신 범위 결과 대기 여부, 이동 후 다시 선택할 건물 복합키 |
| `property-list-controller.js` | `clusterSelection` | 선택한 클러스터의 원본 목록, 취소할 요청과 관심 변경 기록 |
| `property-detail-controller.js` | `current` | 열린 상세의 복합키, 취소할 요청, 상세 응답과 관심 변경 값 |
| `map-search.js` | `pendingFavoriteIds` | 카드와 모달이 공유하는 관심 요청 중인 건물 복합키 |

```text
화면 변경 시작 → viewport.cancel()
├─ pending = true → 소재지 검색은 새 범위 결과를 기다림
├─ clearTimeout(timer) → 예약된 지도 조회 취소
├─ listController.clearCluster() → 클러스터 선택 해제 및 목록 요청 취소
└─ activeLookup이 있으면 controller.abort() → 범위와 후속 목록 요청 취소

화면 변경 완료 → viewport.schedule(reuseCoveredArea)
├─ cancel()로 남은 예약·요청 정리
├─ 건물에서 지역 집계 단계로 전환 → 현재 결과를 비우고 즉시 로딩 표시
└─ 250ms 뒤 load(reuseCoveredArea) 실행 → 실행 시점의 지도 경계와 줌으로 조회
```

</details>

### 비동기 통신과 경쟁 상태 방어

광화문에서 강남으로 지도를 옮긴 뒤 광화문 응답이 늦게 도착해도 강남 목록을 유지해야 합니다. 이런 **경쟁 상태**를 막으려면 이전 조회를 취소하고 응답을 반영하기 전에 현재 요청인지 다시 확인합니다.

```javascript
activeLookup?.controller.abort(); // 진행 중인 이전 조회가 있으면 취소

// 새 조회를 시작하고 응답을 기다린 뒤, 화면에 반영하기 전에 확인
if (signal.aborted || activeLookup !== lookup) {
    return;
}
```

독립적으로 취소할 조회마다 `AbortController`를 만들고 `controller.signal`을 [map-api.js](../public/assets/map/map-api.js#L11)의 `request()`에 넘깁니다. `abort()`를 호출하면 `signal.aborted`가 `true`가 되고 같은 신호를 쓰는 `fetch()`와 응답 본문 읽기가 중단됩니다. 서버에서 시작한 PHP 처리나 SQLite 쿼리는 계속될 수 있습니다.

```text
viewport-search.js에서 만든 하나의 signal
├─ 범위 조회 → loadViewportResults() → request() → fetch()로 /realEstate/search 요청
└─ 후속 목록이 필요할 때 → loadPropertyList() → request() → fetch()로 /realEstate/list 요청
```

클러스터도 [같은 목록 API](../public/assets/map/map-api.js#L81)를 호출하지만 별도 취소 신호를 씁니다. [viewport.cancel()](../public/assets/map/viewport-search.js)은 클러스터와 범위 요청을 각각 취소합니다. [소재지 검색](../public/assets/map/property-search-controller.js)은 이미 받은 결과를 필터링하므로 이 단계에서는 HTTP 요청을 보내지 않습니다.

| 기능 | 이전 요청을 취소하는 시점 | 성공 응답을 화면에 반영하는 조건 |
| --- | --- | --- |
| [검색어 자동완성](../public/assets/map/keyword-suggestions.js#L118) | 검색어 변경 또는 추천 목록 닫기 | 취소되지 않았고 `requestController === controller`이며 `query === currentQuery` |
| [지도 범위와 후속 목록](../public/assets/map/viewport-search.js) | 지도 이동 또는 새 범위 조회 시작 | `!signal.aborted`이고 `activeLookup === lookup` |
| [클러스터 목록](../public/assets/map/property-list-controller.js#L40) | 다른 클러스터 선택 또는 지도 이동으로 선택 해제 | `clusterSelection === selection` |
| [물건 상세](../public/assets/map/property-detail-controller.js#L36) | 상세 모달 닫기 또는 다시 열기 | `current === detail` |

같은 건물의 상세를 닫고 다시 열면 `idx`는 같아도 요청 객체는 달라집니다. `current === detail`을 검사하면 첫 요청의 응답이 새 모달을 덮어쓰지 않습니다.

## 4. 범위 조회와 응답 반영

지도에서 가까이 보면 건물별 마커와 카드가, 멀리 보면 지역별 건수가 표시됩니다. 두 지도 어댑터는 배율을 같은 조회 단계로 바꿉니다. [Leaflet 조회 단계](../public/assets/map/leaflet/leaflet-map-adapter.js) · [카카오 조회 단계](../public/assets/map/kakao/kakao-map-adapter.js)

| 조회 대상 | Leaflet 줌 | 카카오 레벨 | API의 `zoom_level` |
| --- | --- | --- | --- |
| 개별 건물 | 17 이상 | 3 이하 | 생략 |
| 읍면동 집계 | 14~16 | 4~5 | 5 |
| 시군구 집계 | 10~13 | 6~9 | 9 |
| 시도 집계 | 10 미만 | 10 이상 | 10 |

**공개 건물 조회**는 `/realEstate/search`에서 받은 건물 키를 중복 없이 최대 20개씩 `/realEstate/list`로 보냅니다. 후속 요청 하나라도 실패하면 범위 조회도 실패합니다. 클러스터 목록은 별도로 조회하여 해당 목록에만 오류를 표시합니다. [목록 요청](../public/assets/map/map-api.js#L81) · [클러스터 조회](../public/assets/map/property-list-controller.js#L40)

**로그인한 회원의 건물 조회**는 범위 응답에 `is_favorite`가 있어 바로 카드를 그립니다. `favorites_only=0`은 전체, `1`은 관심 건물만 반환합니다. 둘 다 `Cache-Control: private, no-store`를 적용하며, 옵션을 생략하면 공개 조회가 됩니다. [입력 검증](../src/realEstate/logic/searchValidate.php#L101) · [범위 API](../src/realEstate/searchService.php#L22)

결과가 없으면 `200`과 빈 배열을 받습니다. 잘못된 옵션이나 지역 집계의 관심 옵션은 `400`, 개인화 조회의 비로그인·세션 만료는 `401`, 역할 오류는 `403`, DB 오류는 `500`입니다.

<details>
<summary>범위 요청부터 최신 결과 반영과 오류 처리까지</summary>

```text
viewport.load(reuseCoveredArea)
├─ 조회 범위 결정
│  ├─ 드래그 + 마지막 성공 결과 있음 + 같은 zoomKey·조회 단계
│  │  └─ 현재 경계와 이전 경계(bf_*)를 전송
│  └─ 그 외 → 현재 경계만 전송하고 로딩 표시
├─ loadViewportResults() → GET /realEstate/search
│  ├─ 로그인한 회원의 건물 조회 → favorites_only=0 → 범위 응답을 바로 사용
│  ├─ 공개 건물 조회 → loadPropertyList() → 중복을 제거한 idx로 최대 20개씩 /realEstate/list 순차 조회
│  │  ├─ idx가 0개면 빈 배열 사용
│  │  └─ 처음 받은 idx 순서대로 정렬하고 목록 응답에 없는 물건은 제외
│  └─ 지역 집계 → 범위 응답을 바로 사용
├─ 성공 응답
│  ├─ 요청이 취소됐거나 현재 요청과 다름 → 응답 무시
│  └─ 현재 요청
│     ├─ 증분 조회 → 범위 안에 남은 기존 결과에 새 결과를 병합
│     │  └─ 건물은 idx, 집계는 시도·시군구·읍면동 조합으로 중복 제거
│     ├─ 조회 중 확정된 관심 등록·해제 상태 반영
│     ├─ coveredResults와 currentResults 갱신 → 대기 해제
│     ├─ renderResults() → 현재 필터를 적용하고 마커와 목록 갱신
│     └─ handleViewportResults() → 대기 중인 검색의 첫 결과로 이동하거나 저장한 건물 재선택
└─ 오류와 종료
   ├─ 취소된 요청 → 오류 안내 생략
   ├─ 개인화 조회 401 → 이전 결과를 비우고 로그인 화면으로 이동
   ├─ 일반 조회 실패 → 대기 해제, 현재 결과와 재선택할 복합키를 비우고 오류 표시
   └─ finally → 끝난 요청이 아직 활성 요청일 때만 activeLookup 정리
```

</details>

### 이전 범위와 겹치는 영역 처리

북동쪽 경계는 `lat_01`, `lng_01`, 남서쪽은 `lat_02`, `lng_02`입니다. 이전 경계에는 `bf_`를 붙입니다. 브라우저는 현재 범위에 남은 기존 행과 새 행을 합칩니다. [범위 조회](../public/assets/map/viewport-search.js) · [요청 조건 구성](../public/assets/map/map-api.js#L47) · [결과 병합](../public/assets/map/viewport-search.js)

| 이전 범위와의 관계 | 서버의 조회 범위 |
| --- | --- |
| 이전 경계가 없거나 겹치지 않음 | 현재 범위 전체 |
| 이전 범위가 현재 범위를 모두 포함 | 새 결과 없음 |
| 새로 드러난 사각형이 1~2개 | 해당 사각형을 사용하고 2개면 `OR`로 연결 |
| 새로 드러난 사각형이 3개 이상 | 현재 범위 전체에서 이전 범위 제외 |

겹친 영역은 `NOT` 조건으로 제외해 SQLite 범위 쿼리를 한 번만 실행합니다. [서버 범위 계산](../src/realEstate/logic/realEstateBoundsFunction.php#L10) · [서버 SQL 조건](../src/realEstate/logic/realEstateWhereFunction.php#L15) · [범위 조회 실행](../src/realEstate/searchService.php#L49)

## 5. 소재지 검색과 마커 및 카드 선택

**검색 버튼**은 현재 범위에서 첫 일치 항목으로 이동합니다. **자동완성 후보**를 선택하면 기존 소재지 필터를 해제하고 지도 밖의 후보로도 이동할 수 있습니다. 두 동작 모두 현재 줌을 유지합니다.

- **검색**은 검색어를 NFC로 정규화하고 소문자로 바꾼 뒤 앞뒤 공백을 제거합니다. 건물의 제목·주소·소재지·도로명·건물명 또는 행정구역 이름을 비교합니다. 이동 후 전체 범위를 다시 조회하고 `targetIdx`가 있으면 같은 건물을 다시 선택합니다. [검색 폼 제출](../public/assets/map/map-search.js) · [소재지 검색](../public/assets/map/property-search-controller.js) · [검색 결과 이동](../public/assets/map/property-search-controller.js) · [이동 후 재선택](../public/assets/map/property-search-controller.js)
- **마커와 카드**는 같은 `idx`로 상세를 엽니다. 카드의 별은 관심 상태만 바꿉니다. 단독 마커의 제목 팝업은 상세 창이 닫혀 있을 때 표시할 수 있습니다. [카드 클릭](../public/assets/map/map-search.js) · [단독 마커 선택](../public/assets/map/map-search.js) · [마커와 카드 선택](../public/assets/map/map-search.js) · [클러스터 선택](../public/assets/map/map-search.js)

<details>
<summary>검색 결과 유무와 카드·마커·클러스터 선택에 따른 분기</summary>

```text
소재지 검색 폼 제출 → 기본 제출 차단 → searchController.submit(value)
├─ 클러스터 선택 해제 → 검색어 정규화
├─ 이전 재선택 대상 초기화
└─ 조회 상태에 따라 분기
   ├─ 검색어가 비어 있음 → 가능한 현재 결과에서 검색 필터 해제, 위치 유지
   ├─ 검색어가 있고 새 범위를 기다리거나 현재 결과가 없음
   │  └─ 다음 성공 응답에 검색어 적용 → 일치 항목이 있으면 첫 번째 좌표로 이동
   └─ 검색어가 있고 현재 결과 사용 가능 → 즉시 필터 적용
      ├─ 일치 0건 → 안내 표시, 위치 유지
      └─ 일치 있음 → 첫 일치 항목의 좌표로 이동
         └─ 개별 물건은 마커·카드를 선택하고, 이동 후 전체 조회에서 다시 선택

물건 카드 클릭 → handlePropertyAction()
├─ 관심 버튼 또는 버튼 안의 별 아이콘 → 관심 상태 전환 경로
│  └─ 요청 중이거나 원본 목록에 해당 물건이 없으면 처리 종료
└─ 카드의 다른 영역 → detailController.open()으로 상세 모달 열기
   ├─ 검색어가 있고 현재 범위에 같은 idx가 있음 → moveToProperty()로 해당 좌표로 이동
   └─ 그 외 → 카드와 해당 마커를 선택하고, 마커가 없으면 카드만 선택

마커 또는 클러스터 선택
├─ 단독 건물 마커 → 마커와 해당 카드를 선택하고 상세 모달 열기
├─ 건물 클러스터 → handleClusterClick()에서 대기 검색과 재선택 대상 해제
│  ├─ Leaflet 줌 17 이상 또는 카카오 레벨 2 이하
│  │  └─ listController.openCluster(idxs) → 기존 요청 취소 → 목록 펼치기 → 소속 건물 조회
│  │     ├─ 선택 유지 + 성공 → 최신 관심 상태를 반영하고 목록 표시
│  │     ├─ 선택 유지 + 실패 → 클러스터 목록 오류 표시
│  │     └─ 선택 해제 또는 교체 → 이전 응답 무시
│  └─ 그 외 → 클러스터 중심에서 두 단계 확대. 공급자의 줌 한도 적용
└─ 지역 집계 마커 → 대표 좌표로 이동하고 하위 단계로 확대
   └─ 시도 → 시군구 → 읍면동 → 건물. 대기 검색과 재선택 대상은 비우고 검색어 유지
```

</details>

### 자동완성 후보 선택

후보를 방향키와 Enter 또는 클릭으로 선택하면 검색창에 후보 이름이 남습니다. `moveToSuggestion()`이 클러스터 선택을 해제하고 후보 좌표로 이동합니다. [후보 선택](../public/assets/map/keyword-suggestions.js#L224) · [후보 위치 이동](../public/assets/map/property-search-controller.js)

1. 마지막 편집 키를 뗀 뒤 300ms 후에 추천을 조회합니다. 붙여넣기는 입력 시점부터 기다립니다. 한글 조합 중에는 확정된 앞부분이 두 글자 이상이면 그 부분만 사용합니다. [입력 이벤트](../public/assets/map/keyword-suggestions.js#L48) · [조회 예약](../public/assets/map/keyword-suggestions.js#L103)
2. `GET /realEstate/suggestions?keyword=…` 응답을 기다리는 동안은 이전 후보를 선택할 수 없습니다. 현재 요청과 검색어가 일치하면 후보를 최대 5개 표시하고 ARIA 상태를 갱신합니다. [추천 요청](../public/assets/map/map-api.js#L31) · [추천 목록](../public/assets/map/keyword-suggestions-view.js#L52) · [추천 API](../src/realEstate/suggestionsService.php#L10)
3. 검색어 변경, 목록 닫기, 포커스 이탈, 페이지 이탈 시 예약과 요청을 취소합니다. [추천 요청 취소](../public/assets/map/keyword-suggestions.js#L75)

### 물건 상세 조회

모달을 닫거나 다른 건물을 열면 이전 상세 요청을 취소합니다. 상세 조회는 범위·클러스터 조회와 별도 `AbortController`를 씁니다. [상세 열기](../public/assets/map/property-detail-controller.js#L36) · [상세 요청](../public/assets/map/map-api.js#L112) · [조회 취소](../public/assets/map/property-detail-controller.js#L22)

- **상세 제목**은 소재지(`faddr`), 주소(`addr`), 기본 제목 순으로 정합니다. 현재 응답에는 사진이 없습니다. 사진 두 장 이상을 전달하면 수동 캐러셀을 표시합니다. [모달 열기](../public/assets/map/property-detail-view.js#L91) · [상세 표시](../public/assets/map/property-detail-view.js#L115) · [사진 템플릿](../public/index.php#L169)
- **포커스**는 모달을 연 카드 버튼이나 마커로 돌아갑니다. 마커가 사라졌거나 숨겨졌다면 지도로 돌아갑니다. [Leaflet 마커 선택](../public/assets/map/leaflet/leaflet-map-adapter.js) · [카카오 마커 선택](../public/assets/map/kakao/kakao-map-adapter.js) · [포커스 복귀](../public/assets/map/property-detail-view.js#L194)

<details>
<summary>모달 열기·닫기와 포커스 복귀 순서</summary>

```text
detailController.open(idx, trigger)
├─ 이전 상세 조회가 있으면 취소
├─ 현재 상세 요청을 등록 → Bootstrap 모달 열기
│  └─ 로딩 문구 표시 + 관심 버튼 비활성화
├─ loadPropertyDetail(idx, signal) → GET /realEstate/detail?idx=…
│  ├─ 현재 상세 요청 + 성공 → 건물 정보와 관심 상태 표시
│  │  └─ 조회 중 확정된 최신 관심 등록·해제 상태가 있으면 응답에 반영
│  ├─ 현재 상세 요청 + 오류 → 모달에 오류 표시
│  │  └─ 네트워크·JSON 파싱 오류는 공통 문구, API 오류는 응답 문구 사용
│  └─ 모달 닫힘 또는 요청 교체 → 이전 성공·오류 응답 무시
└─ 모달 닫기
   ├─ 닫히기 시작 → 활성 물건 해제, 상세 요청 취소, 사진 캐러셀 정리
   └─ 닫기 완료 → 포커스 복귀
      ├─ 목록 버튼 또는 지도 마커 요소가 DOM에 있고 보임 → 해당 요소
      ├─ 목록에서 열었고 버튼이 사라졌거나 숨겨짐 + 목록 결과 영역이 보임 → 목록 결과 영역
      └─ 그 외 → 지도
```

</details>

서버는 `idx`를 검증한 뒤 SQLite에서 건물 한 건을 읽습니다. 내부 인증에서 `401`이 나오면 비회원으로 계속 조회하고 `is_favorite`를 생략합니다. 인증·인가를 통과하면 본인의 관심 여부를 반환합니다. [상세 API](../src/realEstate/detailService.php#L12) · [조회 회원 확인](../src/realEstate/logic/realEstateCommonFunction.php#L13) · [건물 조회](../src/realEstate/logic/realEstateCommonFunction.php#L47)

<details>
<summary>상세 API 응답 코드와 회원 역할</summary>

| 주요 HTTP 응답 | 응답 코드 | 조건 |
| --- | --- | --- |
| 200 | `REAL_ESTATE_SEARCHED` | 상세 한 건 조회 성공 |
| 400 | `INVALID_SEARCH_INPUT` | 복합키 누락 또는 형식 오류 |
| 403 | `FORBIDDEN` | 인증된 회원의 역할 인가 실패 |
| 404 | `REAL_ESTATE_NOT_FOUND` | 해당 복합키의 건물 없음 |
| 500 | `DATABASE_ERROR` | SQLite 연결, 회원 조회 또는 상세 조회 실패 |
| 500 | `SESSION_ERROR` | 세션 시작 실패 |

현재 회원 스키마에서 저장 가능한 역할은 `user`와 `admin`이며, 두 역할 모두 상세 조회의 역할 검사를 통과합니다. [회원 스키마](../schema/member.sql#L6) · [회원 인가](../src/member/logic/authorization.php#L6) · [DB 연결과 세션 준비](../src/routing/index.php#L73) · [세션 오류 응답](../src/http/sessionFunction.php#L39)

</details>

## 6. 화면 갱신과 목록 스크롤

먼저 카드를 최대 20개 그립니다. 마지막 카드가 보이면 `IntersectionObserver`가 이미 받은 목록에서 다음 묶음을 추가합니다. **스크롤만으로는 API를 다시 호출하지 않습니다.** [카드 교체](../public/assets/map/property-list-view.js#L41) · [카드 선택](../public/assets/map/property-list-view.js#L57) · [목록 스크롤](../public/assets/map/property-list-view.js#L141)

클러스터를 선택한 동안 새 범위 응답이 도착해도 마커만 갱신하고 **선택한 클러스터 목록을 유지합니다.** 이 목록에도 관심 필터를 적용하고 결과가 비면 전용 안내를 표시합니다. [검색 조건 적용](../public/assets/map/property-search-controller.js) · [범위 목록 표시 조건](../public/assets/map/property-list-controller.js#L79) · [클러스터 목록 표시](../public/assets/map/property-list-controller.js#L25)

<details>
<summary>목록 선택, 빈 결과 안내와 스크롤 처리</summary>

```text
검색 컨트롤러의 renderResults(message)
├─ 현재 결과 없음
│  ├─ 상태 문구 있음 → 마커 비우기, 클러스터 선택이 없으면 목록에 상태 표시
│  └─ 빈 배열 반환
└─ 현재 결과 있음
   ├─ 개별 건물 단계에서 관심 필터가 켜져 있으면 is_favorite가 true인 행만 남김
   ├─ 검색어 부분 일치 적용 → 기존 표시 순서 유지
   ├─ markerView.setMarkers() → 기존 선택 초기화, 최신 결과의 마커 표시
   └─ listController.renderViewport() → 목록 표시 여부 결정
      ├─ 클러스터 선택 유지 중 → 해당 목록의 로딩·오류·결과를 그대로 유지
      ├─ 관심 조회의 건물이 0건 → 관심 물건 없음 안내
      ├─ 검색어가 있고 일치 0건 → 검색어 불일치 안내
      ├─ 개별 건물 → 카드 또는 빈 목록 안내
      └─ 지역 집계 → 확대 안내 또는 집계 없음 안내

목록 렌더링
├─ 목록을 교체하면 최대 20개 카드를 먼저 그리고 스크롤을 맨 위로 이동
├─ 마지막 카드가 실제로 보이면 IntersectionObserver가 다음 묶음을 추가
│  └─ 숨긴 목록 또는 교체 전에 등록한 카드의 알림은 무시
└─ 마커에서 카드 선택
   ├─ 목록이 보이고 렌더 함수가 준비됨 → 대상 카드의 묶음까지 추가
   └─ 카드가 렌더링되어 있으면 상세 버튼에 aria-current를 붙이고 스크롤
```

</details>

## 7. 지도 결과에 관심 상태 반영

**별**을 누르면 해당 건물의 관심 상태를 저장합니다. **관심 필터**를 바꾸면 지도 위치·줌·소재지 검색어를 유지한 채 화면에 표시할 항목을 다시 계산합니다.

### 관심 등록과 해제

같은 건물에 대해서는 한 번에 한 요청만 처리합니다. 세션의 CSRF 토큰이 없으면 로그인으로 이동합니다. 저장에 성공하면 `applyFavoriteChange()`가 서버에서 확정한 값을 세 곳에 전달합니다. [관심 버튼 처리](../public/assets/map/map-search.js) · [세션 확인](../public/assets/map/map-api.js#L122) · [관심 등록·해제 요청](../public/assets/map/map-api.js#L134) · [관심 상태 전달](../public/assets/map/map-search.js)

- [상세 컨트롤러](../public/assets/map/property-detail-controller.js#L92)는 열린 물건의 상태를 바꾸고, 아직 응답이 오지 않았다면 `favoriteChange`에 기록합니다.
- [목록 컨트롤러](../public/assets/map/property-list-controller.js#L130)는 선택한 클러스터의 원본 목록과 `favoriteChanges`를 갱신합니다.
- [범위 조회 모듈](../public/assets/map/viewport-search.js)은 현재 결과, 증분 조회용 결과, 진행 중인 요청에 변경을 반영합니다.

관심 필터가 켜져 있으면 목록과 마커를 다시 그립니다. 포커스가 있던 카드가 사라지면 목록 결과 영역으로 포커스를 옮깁니다. [관심 필터 적용](../public/assets/map/viewport-search.js)

<details>
<summary>카드와 상세 모달의 관심 요청 순서</summary>

```text
목록의 별 또는 상세 모달의 관심 버튼 → togglePropertyFavorite()
├─ 같은 복합키의 관심 요청이 진행 중 → 중복 요청 생략
├─ 카드와 열린 상세 버튼에 대기 상태 표시 → GET /member/session-context로 현재 세션 확인
├─ 비로그인 세션 → 로그인 화면으로 이동
└─ 눌렀을 때 표시된 상태에 따라 복합키와 현재 세션의 CSRF 토큰을 POST로 전송
   ├─ 빈 별 또는 관심추가 → /favorite/register
   ├─ 채운 별 또는 관심삭제 → /favorite/delete
   ├─ 성공 → 서버가 확정한 true 또는 false 반영
   ├─ 실패 → 기존 관심 상태를 유지하고 오류 안내
   └─ finally → 진행 중 상태를 지우고 버튼 다시 활성화
```

</details>

### 관심 필터 전환

회원의 건물 조회에서는 전체 결과와 관심 여부를 함께 받습니다. 관심 필터를 바꾸거나 관심 등록·해제를 완료하면 마지막 결과에 필터를 다시 적용합니다. 범위 조회 요청은 추가하지 않습니다. 범위 조회 중에 필터를 전환하면 응답 도착 시 최신 조건을 적용합니다.

## 동작 확인

1. **드래그한 다음 지도를 확대합니다.** 개발자 도구의 Network에서 같은 배율로 드래그한 요청에만 이전 경계 `bf_*`가 붙는지 확인합니다.
2. **상세를 닫고 다른 건물을 선택합니다.** 첫 응답이 늦어도 두 번째 건물만 표시되어야 합니다. [11번 문서 09절. 지도 화면 동작 확인](11-run-guide.md)
3. **로그인 후 관심 필터를 켰다가 끕니다.** 추가 범위 요청 없이 카드와 상세의 별이 일치하는지 확인합니다. [11번 문서 09절. 관심 필터 확인](11-run-guide.md)

## 지도 API와 저장 규칙

### 부동산 식별자와 지도 영역

건물 `idx`는 `road_cd!_!basement!_!bon!_!bu!_!sigunumd_cd`입니다. 선행 0을 보존하기 위해 각 값을 문자열로 바인딩합니다. `idxs`는 `idx`를 `!_!!_!`로 연결하고 URL 인코딩합니다.

범위 요청에는 북동쪽 `lat_01`, `lng_01`과 남서쪽 `lat_02`, `lng_02`를 보냅니다. 건물 단계에서는 `idxs`로 조회 대상을 좁힐 수 있습니다.

앞의 [배율 표](#4-범위-조회와-응답-반영)는 화면에서 보내는 대표값을 보여 줍니다. [서버 검색 조건](../src/realEstate/logic/searchValidate.php)에서 `zoom_level`이 없거나 2 이하면 건물, 2 초과 5 이하면 읍면동, 5 초과 9 이하면 시군구, 9 초과면 시도를 조회합니다.

<details>
<summary>조회 테이블과 집계 요청 예시</summary>

- 건물은 `real_estate_buildings`에서 조회합니다. `zoom_level`을 명시하면 응답에 `zoom_category`가 포함되며 건물은 `single`입니다.
- 지역은 `real_estate_areas`에서 대표 좌표가 범위 안에 있는 행만 조회합니다. [기본 집계 데이터](../schema/realEstateAreaData.sql)는 동 8건이므로 시군구·시도 단계에서는 빈 배열을 받습니다.
- 범위와 목록의 `data`는 배열이고 상세는 객체입니다. 잘못된 입력은 `400 INVALID_SEARCH_INPUT`, 없는 건물의 상세는 `404 REAL_ESTATE_NOT_FOUND`입니다.

기본 데이터에서 아래 요청은 동 집계 8건을 반환합니다.

```http
GET /realEstate/search?lat_01=37.6&lat_02=37.4&lng_01=127.1&lng_02=126.9&zoom_level=5
```

</details>

### 관심 등록·해제와 조회 표시

로그인한 회원은 건물 단계에서 전체 결과에서 관심 건물을 구분합니다. [범위 입력 검증](../src/realEstate/logic/searchValidate.php#L101) · [검색 응답](../src/realEstate/searchService.php#L22)

- **개인화 조회**는 `Cache-Control: private, no-store`를 사용합니다. 세션이 없거나 만료되면 `401 AUTHENTICATION_REQUIRED`를 반환합니다. 지역 집계에 이 옵션을 보내거나 `0`·`1` 이외의 값을 보내면 `400 INVALID_SEARCH_INPUT`입니다.
- **목록·상세**는 로그인 시에만 `is_favorite`를 포함합니다. 목록은 Handlebars로 카드 20건씩 표시하고 원본 사진이 없으면 자리표시자를 사용합니다.
- **저장** 전에 현재 세션의 CSRF 토큰을 확인합니다. 다른 탭에서 계정을 바꾸면 이후 변경은 현재 계정에 적용됩니다. 새로고침하면 기존 관심 표시가 갱신됩니다.
- **관심 기록**은 [회원 번호와 건물 복합키](../schema/favoriteBuildings.sql)로 구분합니다. `mem_idx`는 인증된 `member.idx`만 사용합니다. 외래키는 `RESTRICT`, 등록일은 UTC이며 주소와 제목은 원본 건물에서 읽습니다.
- **등록**은 [원본 조회와 삽입](../src/favorite/logic/favoriteCommonFunction.php)을 한 SQL 문으로 실행합니다. 신규는 `201 FAVORITE_REGISTERED`, 복합키 중복은 등록일을 유지한 채 `200 FAVORITE_EXISTS`, 건물이 없으면 `404 REAL_ESTATE_NOT_FOUND`입니다.
- **해제**는 본인의 관심 기록만 삭제합니다. 이미 해제했어도 `200 FAVORITE_DELETED`입니다. 등록·해제 응답의 `idx`와 `is_favorite`를 화면에 반영하고 관심 필터가 켜진 건물 단계에서는 목록과 마커를 갱신합니다.

## 지도 SDK 전환

[카카오로 전환](#카카오로-전환) · [SDK 로딩](#공급자와-자산-로딩) · [확대와 선택](#확대와-선택-동작) · [전환 확인](#전환-확인)

1. **공급자 선택** — [map-provider.js](../public/assets/map/map-provider.js#L1)의 `DEFAULT_MAP_PROVIDER`가 불러올 모듈을 정합니다.
2. **SDK 준비** — [leaflet-provider.js](../public/assets/map/leaflet/leaflet-provider.js#L12) 또는 [kakao-provider.js](../public/assets/map/kakao/kakao-provider.js#L10)가 지도와 클러스터 어댑터를 만듭니다.
3. **화면 연결** — [map-search.js](../public/assets/map/map-search.js)가 어댑터에 마커와 검색 이벤트를 연결하고 광화문역에서 첫 조회를 시작합니다.

### 카카오로 전환

카카오 지도에는 접속 주소에 등록한 JavaScript 키가 필요합니다. [index.php](../public/index.php#L26)가 환경 변수의 키를 HTML에 넣고, [지도 초기화 코드](../public/assets/map/map-search.js)가 공급자에 전달합니다.

1. 카카오 개발자 콘솔에서 카카오맵을 활성화하고 JavaScript SDK 도메인에 실제 접속 주소를 등록합니다. 아래 명령의 접속 주소는 `http://127.0.0.1:8080`입니다. [카카오맵 설정](https://developers.kakao.com/docs/ko/kakaomap/common) · [카카오 지도 Web API 가이드](https://apis.map.kakao.com/web/guide/)
2. 프로젝트 루트에서 같은 PowerShell 세션으로 키를 설정하고 PHP 서버를 시작합니다.

   ```powershell
   $env:KAKAO_MAP_JAVASCRIPT_KEY = "<JavaScript 키>"
   php -S 127.0.0.1:8080 -t public public/api/index.php
   ```

3. [기본 공급자](../public/assets/map/map-provider.js#L1)를 `"kakao"`로 바꾸고 새로고침합니다. Leaflet으로 돌아가려면 `"leaflet"`으로 되돌립니다.

### 공급자와 자산 로딩

선택한 지도 SDK만 불러옵니다. [공급자 선택 함수](../public/assets/map/map-provider.js#L16)가 해당 모듈의 `createProvider()`를 호출하면 `mapAdapter`와 `clusterAdapter`를 받습니다.

- **Leaflet**은 CDN에서 1.9.4를 불러와 SRI 해시로 확인하고 로컬 MarkerCluster 1.5.3을 연결합니다. 배경 타일은 OpenStreetMap에서 받습니다. [Leaflet 초기화](../public/assets/map/leaflet/leaflet-provider.js#L12) · [배경 타일 설정](../public/assets/map/leaflet/leaflet-map-adapter.js)
- **카카오**는 `autoload=false`, `libraries=clusterer`로 SDK를 요청합니다. `kakao.maps.load()` 콜백이 15초 안에 실행되지 않으면 초기화에 실패합니다. [카카오 초기화](../public/assets/map/kakao/kakao-provider.js#L10)
- **공통 로더**는 같은 URL의 로딩 작업을 공유합니다. 로딩에 실패하면 해당 요소와 기록을 지워 재시도를 허용합니다. [공통 자산 로더](../public/assets/map/map-asset-loader.js#L11)

```mermaid
flowchart TD
    PAGE["map-search.js"] --> REGISTRY{"map-provider.js에서 공급자 선택"}
    REGISTRY -->|leaflet| LEAFLET["leaflet-provider.js"]
    REGISTRY -->|kakao| KAKAO["kakao-provider.js"]
    LEAFLET --> LEAFLET_SDK["Leaflet SDK와 MarkerCluster 로드"]
    KAKAO --> KAKAO_SDK["카카오 SDK와 clusterer 로드"]
    LEAFLET_SDK --> ADAPTERS["지도·클러스터 어댑터 반환"]
    KAKAO_SDK --> ADAPTERS
    ADAPTERS --> WIRING["map-search.js에서 화면 동작 연결"]
    WIRING --> MARKERS["PropertyMarkerView"]
    WIRING --> SEARCH["검색 컨트롤러와 범위 조회"]
    WIRING --> CLUSTER["클러스터 클릭 시 확대 또는 목록 조회"]
```

`PropertyMarkerView`가 두 어댑터를 사용합니다. 지도 준비, 이동 시작, 이동 완료 이벤트는 각각 `load()`, `cancel()`, `schedule()`로 이어집니다. [마커와 검색 연결](../public/assets/map/map-search.js) · [지도 이벤트 연결](../public/assets/map/map-search.js)

### 확대와 선택 동작

**카카오 레벨 3**에서는 건물이 보여도 클러스터를 누르면 확대됩니다. 레벨 2 이하에서 클러스터 목록이 열립니다.

| 동작 | [Leaflet 줌](../public/assets/map/leaflet/leaflet-map-adapter.js) | [카카오 레벨](../public/assets/map/kakao/kakao-map-adapter.js) |
| --- | --- | --- |
| 광화문역에서 지도 시작 | 17 | 2 |
| 개별 건물 범위 조회 | 17 이상 | 3 이하 |
| 클러스터 목록 열기 | [17 이상](../public/assets/map/leaflet/leaflet-map-adapter.js) | [2 이하](../public/assets/map/kakao/kakao-map-adapter.js) |

- **클러스터**를 누르면 어댑터가 중심과 건물 복합키를 `{ center, idxs }`로 전달합니다. [Leaflet 클러스터 처리](../public/assets/map/leaflet/leaflet-marker-cluster-adapter.js#L69) · [카카오 클러스터 처리](../public/assets/map/kakao/kakao-marker-cluster-adapter.js#L90)
- [배율 판정](../public/assets/map/map-search.js) 후 기준에 도달했으면 [건물 목록](../public/assets/map/property-list-controller.js#L40)을 엽니다. 멀리서 누르면 공급자의 한도 안에서 클러스터 중심으로 두 단계 확대합니다.
- [단독 마커](../public/assets/map/map-search.js)를 누르면 선택한 건물의 상세 창이 열립니다.

### 전환 확인

1. 개발자 도구의 Network에서 선택한 공급자의 모듈과 SDK 요청을 찾습니다. 광화문역 주변에 건물 마커가 보이는지 확인합니다.
2. 위 표의 목록 배율에서 클러스터와 단독 마커를 차례로 누릅니다. 각각 목록과 상세가 열려야 합니다.
3. 로그인한 뒤 개별 건물이 보이는 배율에서 관심 필터를 켰다가 끕니다. `/realEstate/search`가 추가 호출되지 않는지 확인합니다. [관심 필터와 실패 처리](#7-지도-결과에-관심-상태-반영)

---

[← 04. 인증과 인가](04-auth-guide.md) · [전체 목차](../README.md) · [06. 게시판 →](06-board-guide.md)
