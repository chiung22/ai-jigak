# AI 말대로 가면 지각

**https://ai-jigak.vercel.app**

약속보다 일찍 도착했을 때 씁니다. 남은 시간을 타이머처럼 돌리면, AI가 추천한 가게에 걸어갔다 오면 몇 분 지각하는지 도장이 찍힙니다. 제시간에 돌아올 수 있는 가게만 남습니다.

**약속 35분 전, 여덟 역에서 위치를 찾은 AI 추천 밥집 267곳은 갔다 오면 전부 지각입니다.** 30분 먹고 3분 여유를 둔 결과이고, 15분만 먹어도 128곳은 지각입니다. (2026년 12월 27일 주)

## 할 수 있는 것

- 다이얼을 돌리면 남은 시간이 바뀌고, 못 가게 되는 가게에 바로 도장이 찍힙니다. 키보드로도 됩니다.
- 내 위치를 넣으면 거기서 출발해 가게에 들렀다 약속 역까지 가는 시간으로 다시 셉니다. 역, 건물, 가게 이름으로 찾거나 휴대폰의 지금 위치를 씁니다. 위치는 기기 안에서만 쓰고 보내지 않습니다.
- 가게를 누르면 걸어갈 길, 자리에서 일어날 시각, AI가 그 가게를 두고 한 말이 나옵니다.
- "성수역으로 07:40까지 갈게"처럼 약속 상대에게 바로 보낼 수 있습니다. 보낸 주소를 열면 같은 시간으로 열립니다.
- 역마다 주소가 따로 있습니다: [강남](https://ai-jigak.vercel.app/gangnam) [성수](https://ai-jigak.vercel.app/seongsu) [종로3가](https://ai-jigak.vercel.app/jongno3ga) [을지로3가](https://ai-jigak.vercel.app/euljiro3ga) [신촌](https://ai-jigak.vercel.app/sinchon) [건대입구](https://ai-jigak.vercel.app/konkuk) [서면](https://ai-jigak.vercel.app/seomyeon) [해운대](https://ai-jigak.vercel.app/haeundae)

## 자료

| 무엇 | 어디서 |
|---|---|
| AI가 추천한 가게와 AI가 한 말 | [GenRank.com](https://www.genrank.com) API v2 `/questions/results`, "성수 카페 추천해 줘"와 "성수 맛집 추천해 줘" 등 질문 16개 |
| 가게 위치, 내 위치 이름 찾기 | [소상공인시장진흥공단 상가(상권)정보](https://www.data.go.kr/data/15083033/fileData.do) 2026년 9월, [Overture Maps](https://overturemaps.org) 2026-12-16 |
| 걷는 길 | © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, Overture Maps |

지각은 `왕복 걷는 시간 + 머무는 시간 + 여유 3분 − 남은 시간`입니다.

- 걷는 시간은 실제 길을 따라 1분에 67m로 잽니다. 신호를 기다리는 시간은 뺐습니다. 실제 길은 직선거리보다 보통 1.3배 깁니다.
- 내 위치에서 가게까지만은 직선거리에 1.33을 곱한 어림입니다. 가게에서 역까지는 실제 길입니다.
- 카페는 15분, 밥집은 30분(또는 15분) 머뭅니다.
- AI가 부른 이름 가운데 위치를 찾은 곳만 셉니다(약 3분의 2). 어느 지점인지 모르면 뺍니다.
- AI가 한 말은 GenRank에 저장된 답을 그대로 옮기고, 길면 뒤를 자릅니다.

## 매주 바뀝니다

`.github/workflows/weekly.yml`이 월요일 새벽에 새 답을 받아 다시 계산합니다. 저장소 Secrets에 `GENRANK_API_KEY`가 있어야 합니다. 받기나 검사에 실패하면 지난주 화면이 그대로 남습니다.

```sh
pip install -r requirements.txt
GENRANK_API_KEY=... python tools/fetch.py
python tools/locate.py && python tools/walk.py && python build.py && python -m unittest
```

위치와 길 자료는 석 달에 한 번쯤 새로 받습니다. 상가정보를 `cache/shops.zip`에 두고 `python tools/places.py && python tools/roads.py && python tools/shops.py && python tools/spots.py`를 돌립니다.

코딩에는 Claude Code를 썼습니다.
