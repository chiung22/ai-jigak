# AI 말대로 가면 지각

**https://ai-jigak.vercel.app** · [시연 영상 53초](https://youtube.com/shorts/nn6s-i_SrwY) ([원본 파일](video/ai-jigak.mp4))

약속보다 30분에서 한 시간쯤 먼저 도착한 사람이 씁니다.

**AI의 추천 한 줄만 믿고 나섭니다. 언제 돌아설지는 내가 정합니다.** `가 보기`를 누르면 회중시계 속 지도에서 사람이 실제 길을 걷고 바늘이 빠르게 돕니다. 가게까지 몇 분인지는 AI가 말하지 않았으니 모릅니다. 가다가 `돌아서기`를 누르거나, 가게에 닿아 먹다가 `그만 먹고 일어나기`를 누릅니다. 그동안 약속까지 남은 분이 줄고, 기다리는 친구의 말이 뜹니다(`나 도착!` → `어디야?` → `배고파, 먼저 들어간다`). 끝나면 **`30분 먹고 17분 지각`** 도장과 함께 **늦지 않는 마지막 때**(`15:29에는 일어났어야`, `13분만 먹고`)를 알려 줍니다. `친구도 시키기`를 누르면 친구가 같은 가게, 같은 시간으로 해 보고 두 결과를 나란히 봅니다. 해 보지 않아도 바로 아래에서 **걸어서 제시간에 다녀올 밥집과 카페**를 추천받습니다. 가게·길·시간·AI의 말은 모두 실제 자료이고, 친구의 말만 지은 것입니다.

![나서기 전 첫 화면, 약속에 늦어 친구가 기다리는 순간, 30분 먹고 17분 지각 도장과 일어났어야 할 시각](video/screens.png)

**약속 45분 전에 나서면 AI 추천 밥집 두 곳 중 한 곳 넘게 지각합니다(261곳 중 133곳, 51%). 60분 전이면 20%, 35분 전이면 93%입니다.** 밥 먹는 시간 30분을 두고 실제 길로 왕복한 시간입니다. 8개 역 걸어서 10분 안(도로 670m · 직선 약 545m)에 상가정보 기준 보통 가게가 9,480곳 있는데도, AI 추천 세 곳 중 한 곳 넘게 걸어서 10분 밖입니다(410곳 중 141곳, 34% — 카페 53/149곳 · 밥집 88/261곳). 직선거리로는 10분 안인데 실제 길(중앙 1.23배)로 걸으면 10분 밖으로 밀리는 곳이 39곳이고, 답에서 AI가 가게 이름을 적은 522줄 중 걷는 시간이나 거리도 함께 적은 건 5줄뿐입니다. AI 1곳만 추천한 집이 2곳 이상 함께 추천한 집보다 멉니다(1곳만 327곳 중앙 546m, 2곳 이상 83곳 중앙 419m). (2026년 12월 27일 주 기준, 매주 새 AI 답으로 자동 갱신)

## 실행 방법

만들어 둔 화면(`site/`)이 저장소에 들어 있어 API 키 없이 바로 열립니다.

```sh
git clone https://github.com/chiung22/ai-jigak.git
cd ai-jigak
python -m http.server -d site 8123   # 브라우저에서 http://127.0.0.1:8123
```

이번 주 답을 받아 다시 만들 때:

```sh
pip install -r requirements.txt
GENRANK_API_KEY=<발급받은 키> python tools/fetch.py
python tools/locate.py && python tools/walk.py
python build.py && python -m unittest
```

## GenRank.com API와 자동 갱신

- **쓴 API:** `GET /api/v2/questions/results?language=ko&region_id={region}&slugs=places-cafes--{region},places-dining--{region}` (15개 동네의 카페와 맛집, 질문 30개)
- **매주 자동 갱신:** [`weekly.yml`](.github/workflows/weekly.yml)이 월요일·수요일 새벽 4시 41분(한국 시간, `cron: '41 19 * * 0,2'`)에 `tools/fetch.py`로 새 주 답을 받아 `data/`에 저장하고, `build.py`와 `unittest` 통과 시 자동 커밋·푸시합니다. [실행 기록](https://github.com/chiung22/ai-jigak/actions/workflows/weekly.yml)
- **키:** 저장소 Secrets(`GENRANK`)와 환경 변수에서만 읽습니다. 화면은 받아 둔 정적 파일을 쓰므로 브라우저에 키가 가지 않습니다.
- **출처 링크:** 첫 화면·예시(`#exl`)·붙여넣기 결과·`/cafe/`·`/dining/`·`/q/.../`·`/report/`·가게 창과 695개 가게 전용 페이지의 **모든 가게 행**에 GenRank 가게(`/ko-kr/e/...`) 링크를, 통계에는 바로 아래에 원본 질문(`/ko-kr/q/...`) 링크와 측정 주를 적습니다.

## 오류 · 빈 결과 · 느린 응답 안내 ([`app.js` 1~50줄](app.js))

실제 화면 상태 처리는 [`app.js`](app.js) 최상단(`showStatus`, `startSlowTimer(3000ms)`, `fetchJsonWithTimeout(12000ms)`, `renderEmptyRecommendation`, `renderPasteFailure`, `offline`/`online` 리스너)과 [`map.js`](map.js)(12초 타임아웃)에서 직접 처리합니다.

![연결이 느릴 때, 인터넷이 끊겼을 때, 다녀올 가게가 없을 때](video/states.png)

| 상황 | 화면에 나오는 말 |
|---|---|
| 갈 곳이 없음 | `다녀올 수 있는 밥집이 없어요. 카페는 N곳 있고, 밥집은 약속 N분 전부터 있어요.` |
| 붙여 넣은 글에서 가게를 못 찾음 | `○○역 둘레에서 찾은 가게가 없어요. 약속 장소가 글 속 동네와 같은지 봐 주세요.` |
| 3초 넘게 느림 | `장소 목록을 불러오는 중이에요. 연결이 느립니다.` |
| 인터넷 끊김, 12초 초과, 실패 | `장소 목록을 못 불러왔어요.` + `다시 시도` 버튼 (`#retry`) |
| GenRank API 실패 | `tools/fetch.py`에서 지수 백오프로 4회 재시도, 실패 시 지난주 `site/` 유지 |

## 할 수 있는 것

- **AI 말대로 가 보기:** `다른 추천`으로 다른 가게도 해 보고, 약속 장소나 시간을 바꾸면 그 조건으로 나섭니다. 붙여 넣은 내 AI 답으로도 됩니다. 친구에게 보내는 주소에는 약속 장소, 가게, 남은 분, 내 결과만 담고 내 위치는 담지 않습니다.
- **AI 답 붙여넣기 & 지각 성적표 PNG:** ChatGPT나 제미나이의 답을 붙여 넣으면 글 속 가게를 브라우저 안에서만 찾아 지각 도장을 찍고, 종이 영수증 형태의 **지각 성적표 PNG 그림**으로 바로 저장·공유합니다.
- **매주 새로 뜬 곳:** 지난주 답에는 없다가 이번 주에 처음 나온 가게 가운데 제시간에 다녀올 곳을 따로 모아 봅니다. 역마다 매주 바뀝니다.
- **내 걸음에 맞추기:** 알람을 켜거나 길을 찾은 가게는 다음에 열 때 `제시간에 왔어요?`라고 한 번 묻고, 늦었다면 그 뒤로 더 느린 걸음으로 셉니다. 답은 이 기기에만 둡니다.
- **추천 받기 & 가게 창:** 밥집·카페를 따로 보고 싫은 곳을 떼어 남은 곳만 링크로 보냅니다. 가게를 누르면 실제 길·일어날 시각·알람·달력(`.ics`)·카카오맵·GenRank 원본으로 이어집니다.
- **전국 어디든 & 다시 열 때:** 역·건물·주소를 넣으면 실제 길로 재고, 자주 가는 약속 장소 4곳과 **최근 검증한 AI 답**을 기기(`localStorage`)에 저장해 다음에 열면 맨 위에서 이어서 봅니다.

## 주소 (정적 744페이지 · `sitemap.xml` · 전용 OG 19종 · JSON-LD)

- 역 15곳 `/gangnam/`, `/seongsu/` … · 질문 30곳 `/q/places-dining--<지역>/` … · 분류 `/cafe/`, `/dining/` · 8개 역 비교 `/report/`
- **가게(브랜드)별 전용 페이지 695곳** `/<역>/shop/<가게>/`: [강남교자](https://ai-jigak.vercel.app/gangnam/shop/%EA%B0%95%EB%82%A8%EA%B5%90%EC%9E%90-seoul-gangnam/) · [까치화방 강남점](https://ai-jigak.vercel.app/gangnam/shop/%EA%B9%8C%EC%B9%98%ED%99%94%EB%B0%A9-%EC%B9%B4%ED%8E%98-%EA%B0%95%EB%82%A8%EC%A0%90-seoul-gangnam/) · [꿉당 성수점](https://ai-jigak.vercel.app/seongsu/shop/%EA%BF%89%EB%8B%B9-%EC%84%B1%EC%88%98%EC%A0%90-seoul-seongdong/)

## 자료와 계산

`지각 = 왕복 걷는 시간 + 머무는 시간(카페 15분, 밥집 30분) − 남은 시간`. 걷는 시간은 실제 도로 최단 경로를 1분에 67m로 잽니다.

- AI 추천과 원문: [GenRank.com](https://www.genrank.com), 타 지역은 [genrank_chiki](https://github.com/chiung22/genrank_chiki)가 수집한 GenRank 답
- 가게 위치·주소: [소상공인시장진흥공단 상가정보](https://www.data.go.kr/data/15083033/fileData.do), [Overture Maps](https://overturemaps.org) · 길과 역: © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors

AI 코딩 도구(Claude Code, Gemini)와 함께 만들었고, 주제와 기능은 사람이 정했습니다. 자세한 계산 방법과 전국 지도 갱신은 [docs/DETAILS.md](docs/DETAILS.md)에 있습니다.
