# AI 말대로 가면 지각

**https://ai-jigak.vercel.app**

[시연 영상 53초 (YouTube)](https://youtube.com/shorts/nn6s-i_SrwY) · [원본 파일](video/ai-jigak.mp4)

**[매주 월요일 새벽 GenRank 새 답으로 자동 갱신](.github/workflows/weekly.yml)** (실패하면 수요일에 한 번 더, 그래도 안 되면 지난주 화면을 그대로 둡니다) · [실행 기록](https://github.com/chiung22/ai-jigak/actions/workflows/weekly.yml)

![약속을 넣은 첫 화면, 추천 받기, 가게를 눌러 나오는 길과 시각](video/screens.png)

지하철역에서 만나기로 했는데 30분에서 한 시간쯤 먼저 도착한 사람이 씁니다. ChatGPT나 제미나이가 추천한 맛집 답을 그대로 붙여 넣으면 실제 도로망으로 왕복 시간을 재 **`25분 지각` 도장을 찍어 검증**하고, 내 위치·약속 장소·약속 시간을 기준으로 **걸어갔다 제시간에 돌아올 수 있는 밥집과 카페만** 골라 줍니다.

**약속 45분 전에 나서면 AI 추천 밥집 두 곳 중 한 곳 넘게 지각합니다(261곳 중 133곳, 51%). 60분 전이면 20%, 35분 전이면 93%입니다.** 밥 먹는 시간 30분을 두고 실제 길로 왕복한 시간입니다. 8개 역 걸어서 10분 안(도로 670m · 직선 약 545m)에 상가정보 기준 보통 가게가 9,480곳 있는데도, AI 추천 세 곳 중 한 곳 넘게 걸어서 10분 밖입니다(410곳 중 141곳, 34% — 카페 53/149곳 · 밥집 88/261곳). AI 6개 모델을 따로 재면 Naver AI Tab(46%)이 Google AI Overviews(22%)보다 2.1배 더 자주 걸어서 10분 밖으로 보냅니다(중앙 584m vs 381m). 직선거리로는 10분 안인데 실제 길(중앙 1.23배)로 걸으면 10분 밖으로 밀리는 곳이 39곳이고, AI 1곳만 추천한 집이 2곳 이상 함께 추천한 집보다 멉니다(1곳만 327곳 중앙 546m, 2곳 이상 83곳 중앙 419m). (2026년 12월 27일 주 기준, 매주 새 AI 답으로 자동 갱신)

## 설치 및 실행 방법

저장소를 내려받아 로컬에서 바로 실행할 수 있습니다. 미리 빌드된 정적 파일(`site/`)이 들어 있어 서버만 띄워 바로 확인할 수 있고, GenRank API 키를 넣어 최신 주간 데이터로 다시 빌드할 수도 있습니다.

```sh
git clone https://github.com/chiung22/ai-jigak.git
cd ai-jigak
pip install -r requirements.txt

# (선택) GenRank API v2에서 이번 주 AI 추천 새로 받기
GENRANK_API_KEY=<발급받은_키> python tools/fetch.py
python tools/locate.py && python tools/walk.py

# 정적 페이지(전체 744페이지) 빌드 및 자동 테스트 실행
python build.py && python -m unittest

# 로컬 서버 실행 → 브라우저에서 http://127.0.0.1:8123 열기
python -m http.server -d site 8123
```

- **사용한 GenRank API v2:** `GET /api/v2/questions/results?language=ko&region_id={region}&slugs=places-cafes--{region},places-dining--{region}` (15개 동네 × 2질문 = 30개 질문)
- **주간 자동 갱신 ([`.github/workflows/weekly.yml`](.github/workflows/weekly.yml)):** `on: schedule: [{ cron: '41 19 * * 0,2' }]` — 매주 월·수 새벽 04:41(KST) GitHub Actions가 자동으로 `tools/fetch.py` → `tools/locate.py` → `tools/walk.py` → `build.py` → `python -m unittest`를 실행해 `data/`, `site/`, `README.md`를 갱신하고 커밋·푸시합니다. 저장소 Secrets에 `GENRANK`(또는 `GENRANK_API_KEY`)가 필요하며, 수신이나 검증에 실패하면 지난주 `site/`를 그대로 유지합니다.

## 쓰던 AI의 답을 붙여 넣으면

ChatGPT나 제미나이가 추천한 맛집 글을 `AI가 알려 준 맛집 붙여넣기`에 그대로 넣으면, 글 속 가게를 찾아 약속까지 실제 길로 왕복해 보고 한 곳씩 `25분 지각`, `9분 여유`를 찍습니다. 결과를 **종이 영수증 형태의 `지각 성적표 PNG` 그림으로 바로 저장**해 공유할 수 있고, 최근 검증한 AI 답은 기기(`localStorage`)에 남아 다시 열면 맨 위에서 바로 이어서 볼 수 있습니다. 아래에서 제시간에 갈 곳을 바로 추천받을 수 있습니다.

![붙여 넣는 칸, 가게마다 찍힌 지각 도장, 지각하는 가게로 가는 길](video/paste.png)

- 글은 브라우저 안에서만 읽고 어디에도 보내지 않습니다. AI를 부르지도 않습니다. 받는 것은 약속 장소 둘레의 가게 이름표(`site/names/`)뿐입니다.
- 둘레 2.5km 안에서 못 찾은 이름은 `못 찾았어요`라고 그대로 적고, 잘못 찾은 가게는 `×`로 뺍니다. 지도에 적힌 이름이 다르면 그 이름도 함께 적습니다.
- 찾는 정도(`node tools/paste_check.cjs`): GenRank에 저장된 AI 문장 403개에서, 이 앱이 이미 아는 AI 추천 목록을 **빼고** 재도 326개(81%)의 가게를 제자리에서 찾습니다. `1. 가게 – 설명`처럼 줄 앞에 이름이 있는 글이면 806번 중 770번(96%)입니다.

## 할 수 있는 것

- **약속 시간 & 큰 지도:** 약속 시간을 넣거나 지도 테두리를 돌리면, 제시간에 다녀올 수 있는 가게는 파란 점, 지각하는 가게는 빨간 ×로 바뀝니다. 시간이 흐르면 남은 분도 저절로 줄고, 주소에는 약속 시각이 담겨(`#1530`) 나중에 열어도 맞습니다. 키보드(방향키 · PageUp/PageDown)로도 돌립니다.
- **약속 장소는 전국 어디든:** 역·건물·동네 이름이나 주소(`테헤란로 152`, `역삼동 736-1`)를 넣으면 그곳에서 직선 2km 안의 AI 추천 가게를 모두 찾아 **실제 길로** 잽니다. 전국 길과 가게를 담은 조각(`site/map/`)을 둘레만 받아 브라우저 안에서 최단 경로를 구합니다(`map.js`).
- **AI 추천이 모자란 곳:** 제시간에 다녀올 AI 추천이 여섯 곳이 안 되면 정부 상가정보의 가까운 밥집·카페로 열두 곳까지 채우고, `AI 추천은 아니지만 가까운 곳`이라고 따로 적습니다(지도에서는 회색 점).
- **내 위치:** 이름을 넣거나 `지금 위치`를 누르면 `내 위치 → 가게 → 약속 장소`로 걷는 시간으로 다시 셉니다. 지도는 두 곳의 한가운데로 맞춰집니다. 약속 장소를 따로 넣지 않았으면 내 위치를 약속 장소로도 봅니다. 지금 위치나 주소를 내 위치로 넣으면 약속 장소는 가장 가까운 역으로 맞춥니다. 내 위치는 링크에 담지 않고 좌표나 주소를 보내지도 않습니다(그 둘레 지도 조각과, 길 이름이 섞여 든 주소 묶음 하나만 받습니다). 약속 장소는 보내는 링크에 담깁니다.
- **실제 도보 경로 · 일어날 시각 알람 · 약속 공유:** 가게를 누르면 역까지의 실제 도로 경로가 그려지고, `지금 출발 → 자리에서 일어나기 → 역 약속` 시각과 AI가 그 가게를 두고 한 원문이 나옵니다. **`일어날 때 알람`**(상단 실시간 카운트다운 · 소리 · 진동), **`달력 알람(.ics)`**, **`보내기`**(같은 시간으로 열리는 링크), **`길 찾기`**(카카오맵)로 바로 이어집니다.
- **추천 받기 (밥집 / 카페 따로):** 추천은 메뉴 종이를 붙인 벽에 나옵니다. 싫은 가게를 떼고 `남은 N곳 보내기`를 누르면, 받은 사람은 그 가게만 보고 하나를 고릅니다. 가입이나 서버 없이 주소에만 담깁니다.
- **AI 6개 모델별 지각률 대결 & 최악 추천 TOP 5:** 첫 화면과 `/report/`에서 `data/names.json` × 실제 도로망을 모델별로 따로 재 `Naver AI Tab`·`Naver AI Briefing`·`Claude Haiku 5.5`·`GPT-6 Luna`·`Gemini 3.5 Flash-Lite`·`Google AI Overviews` 중 누가 제일 멀리 보내는지와 최악 지각 추천 TOP 5(AI 원문·GenRank 가게/질문 링크 포함)를 매주 동적으로 보여 줍니다.
- **다시 여는 이유:** 지도 옆 별표를 누르면 자주 가는 약속 장소를 네 곳까지 저장해 다음에 열 때 맨 위에 띄웁니다. 저장하지 않아도 지난번 약속 장소(`이어서 보기`)와 최근 붙여넣어 검증한 AI 답(`최근 검증 다시 보기`)이 기기 내(`localStorage`)에 남습니다. 매주 월·수 새벽 GenRank 새 주 답으로 가게·모델별 순위·지각 판정이 바뀝니다.

## 주소 구조 (정적 페이지 · `sitemap.xml` 전체 수록)

- **홈 / 역 15곳:** `/` · `/gangnam/` · `/seongsu/` · `/jongno3ga/` · `/euljiro3ga/` · `/sinchon/` · `/konkuk/` · `/seomyeon/` · `/haeundae/` · `/jamsil/` · `/hongdae/` · `/itaewon/` · `/yeouido/` · `/snu/` · `/nowon/` · `/gosok/`
- **다른 약속 장소:** `/#1530@위도,경도,이름`
- **카테고리 2곳:** `/cafe/` (8개 역 AI 추천 카페 전체) · `/dining/` (8개 역 AI 추천 밥집 전체)
- **8개 역 실측 리포트:** `/report/` (8개 역 보통 가게 대비 AI 지각 비교표 · 골목길 뒤집힘 · AI 합의수별 거리 · GenRank 원본 질문 16개)
- **질문 30곳:** `/q/places-cafes--<region>/`, `/q/places-dining--<region>/`
- **가게(브랜드)별 전용 페이지 (695곳):** `/<역>/shop/<가게슬러그>/` (25/35/45/60분 전 지각 판정 · AI 원문 · 카카오맵 · GenRank 가게 및 원본 질문 링크)
  - 예시: [`/gangnam/shop/강남교자-seoul-gangnam/`](https://ai-jigak.vercel.app/gangnam/shop/%EA%B0%95%EB%82%A8%EA%B5%90%EC%9E%90-seoul-gangnam/) · [`/gangnam/shop/까치화방-카페-강남점-seoul-gangnam/`](https://ai-jigak.vercel.app/gangnam/shop/%EA%B9%8C%EC%B9%98%ED%99%94%EB%B0%A9-%EC%B9%B4%ED%8E%98-%EA%B0%95%EB%82%A8%EC%A0%90-seoul-gangnam/) · [`/seongsu/shop/꿉당-성수점-seoul-seongdong/`](https://ai-jigak.vercel.app/seongsu/shop/%EA%BF%89%EB%8B%B9-%EC%84%B1%EC%88%98%EC%A0%90-seoul-seongdong/)

## 써 보는 순서

1. `내 위치`에 `뚝섬역`, `약속`에 `성수역`을 넣습니다. 지도가 두 곳의 한가운데로 옮겨 갑니다.
2. `약속` 시간을 한 시간 뒤로 넣습니다. 지도 테두리를 돌려도 됩니다. 다녀올 수 있는 가게가 파란 점으로 늘어납니다.
3. `추천 받기`를 누르고 `밥집`, `카페`를 오가며 봅니다. 테이프의 `떼기`를 누르면 종이가 떨어집니다. `남은 N곳 보내기`로 보냅니다.
4. 종이 하나를 누릅니다. 지도 위에 실제 걷는 길이 그려지고, 하단에 일어날 시각과 AI 원문이 뜹니다.
5. **`일어날 때 알람`** 또는 **`달력 알람`**, **`보내기`**, **`길 찾기`**를 눌러 바로 이동합니다.
6. 목록 아래 **주변 보통 가게 대비 실측 표**와 `/report/`에서 8개 역 비교와 GenRank 원본 질문 링크 16개를 확인합니다.

## 자료 및 API 경로

| 무엇 | 어디서 |
|---|---|
| AI가 추천한 가게와 AI가 한 말 | [GenRank.com](https://www.genrank.com) API v2 `GET /api/v2/questions/results?language=ko&region_id={region}&slugs=places-cafes--{region},places-dining--{region}` (15개 동네 × 2질문 = 30개 질문. 통계는 처음 고른 8개 역만 냅니다) |
| 다른 지역의 AI 맛집 추천 | 같은 사람이 만든 [genrank_chiki](https://github.com/chiung22/genrank_chiki)가 GenRank API로 매주 받아 둔 답(44개 지역, 위치를 찾은 곳만) |
| 가게 위치, 주변 보통 가게, 전국 주소 | [소상공인시장진흥공단 상가(상권)정보](https://www.data.go.kr/data/15083033/fileData.do) 2026년 9월, [Overture Maps](https://overturemaps.org) 2026-12-16 |
| 걷는 길, 지하철·기차역 | © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, Overture Maps |

지각 계산식: `왕복 걷는 시간 + 머무는 시간 − 남은 시간`

- 제시간에 도착할 수 있는 곳을 억울하게 지각으로 찍지 않도록 여유 3분을 지각에 더하지 않으며, 여유가 1~3분 남은 곳은 **`아슬`**로 구분해 알립니다.
- 걷는 시간은 실제 도로망 최단경로(SciPy `dijkstra`)를 따라 1분에 67m로 잽니다. 신호 대기 시간은 뺐습니다. 실제 길은 직선거리보다 중앙값으로 1.2배쯤 깁니다.
- 역은 출구와 지하 통로로 사방에 이어지므로, 역 120m 안의 길은 역에서 바로 나갈 수 있다고 봅니다.
- AI가 카페로도 밥집으로도 부른 같은 가게는 한 번만 셉니다. 영업시간은 확인하지 않습니다.
- 같은 좌표(30m 이내)의 중복 가게 엔티티는 하나로 병합해 추천 AI 수를 합산합니다.
- 카페는 15분, 밥집은 30분 머뭅니다.

## 화면 크기

휴대폰을 먼저 두고 만들었습니다. 지도 테두리의 손잡이와 버튼은 엄지로 누를 수 있게 44px 이상이고, `check.cjs`가 320 · 360 · 390 · 412 · 720 · 1280px 너비와 Pixel 7, iPhone SE 흉내 화면에서 가로로 넘치는 글자와 가려지는 버튼이 없는지 봅니다. 움직임 줄이기를 켠 기기에서는 화면이 미끄러지지 않습니다.

## 오류 · 빈 결과 · 느린 응답 안내 (실제 처리 코드: [`app.js` 1~50줄](app.js))

실제 화면 상태 처리는 [`app.js`](app.js) 최상단(`showStatus`, `startSlowTimer(3000ms)`, `fetchJsonWithTimeout(12000ms)`, `renderEmptyRecommendation`, `renderPasteFailure`, `offline`/`online` 리스너)과 [`tools/fetch.py`](tools/fetch.py)(지수 백오프 4회 재시도)에서 직접 처리합니다.

![연결이 느릴 때, 인터넷이 끊겼을 때, 다녀올 가게가 없을 때](video/states.png)

| 상황 | 화면 안내 및 동작 |
|---|---|
| 남은 시간이 적어 갈 곳 없음 | `"다녀올 수 있는 밥집이 없어요. 카페는 N곳 있고, 밥집은 약속 N분 전부터 있어요."` |
| 이미 지난 약속 시간을 넣음 | `"14:20은 벌써 지났어요. 약속 시간을 다시 넣어 주세요."` |
| `내 위치` 검색 결과 없음 | `"못 찾았어요. 가까운 지하철역 이름으로 찾아 보세요."` |
| 약속 장소 둘레에 AI 추천이 없을 때 | `"동래역 둘레에는 AI가 추천한 가게가 없어요(가장 가까운 곳이 Nkm). 그래서 가까운 밥집과 카페를 보여 드려요."` |
| 내 위치가 약속 장소에서 4km 넘게 멀 때 | `"○○에서 △△까지는 Nkm라 걸어서 못 가요. △△에서 출발하는 걸로 셌어요."` |
| 처음 열 때 지도가 아직 안 옴 | `"지도를 불러오는 중이에요. 계속 안 뜨면 인터넷을 확인하고 새로 고쳐 주세요."` (자바스크립트가 돌기 전에도 보임) |
| 붙여 넣은 글에서 가게를 못 찾음 | `"○○역 둘레에서 찾은 가게가 없어요. 약속 장소가 글 속 동네와 같은지 봐 주세요."` |
| 지도를 못 불러옴 | `"인터넷을 확인하고 다시 해 주세요."` + **`다시 시도`** |
| 장소 목록 로딩 3초 초과 (느린 응답) | `"장소 목록을 불러오는 중이에요. 연결이 느립니다."` |
| 네트워크 끊김 · 12초 타임아웃 · 불러오기 실패 | `"인터넷이 끊겨 / 장소 목록을 못 불러왔어요."` + **`다시 시도`** 버튼 |
| 위치 권한 거부 · 브라우저 미지원 | `"위치 권한이 꺼져 있어요. 이름으로 찾아 주세요."` |
| 없는 주소 접속 (`404.html`) | `"여기는 없는 역이에요."` + 8개 역 바로가기 링크 |
| GenRank API 주간 갱신 실패 (`tools/fetch.py`) | 지수 백오프 4회 재시도, 주 혼합/응답 부족 시 지난주 `site/` 유지 |

## 전국 지도 · 상가정보 분기 갱신 (선택)

상단의 `## 설치 및 실행 방법`으로 일반 실행과 주간 갱신이 모두 완료됩니다. 석 달에 한 번, 소상공인시장진흥공단 상가정보나 OpenStreetMap 지도가 새로 나왔을 때(`cache/shops.zip`을 받아 둔 뒤)만 아래 명령으로 전국 타일을 다시 만듭니다.

```sh
python tools/nation.py && python tools/roads_kr.py && python tools/places.py && python tools/stations.py && python tools/tiles.py && python tools/extra.py && python tools/addr.py && python tools/spots.py && python tools/more.py --index
```

## AI 코딩 도구

코드와 문서는 AI 코딩 도구(Claude Code, Gemini)와 함께 만들었습니다. 주제와 기능은 사람이 정했습니다.

출처: [GenRank.com](https://www.genrank.com)
