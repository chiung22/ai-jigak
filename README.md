# AI 말대로 가면 지각

약속까지 남은 시간을 타이머처럼 돌리면, AI가 추천한 가게에 갔다 올 때 몇 분 지각하는지 도장이 찍힙니다. 제시간에 돌아올 수 있는 가게만 남습니다.

**약속 35분 전, 여덟 역에서 위치를 찾은 AI 추천 밥집 262곳은 갔다 오면 전부 지각입니다.** 30분 먹고 3분 여유를 둔 결과이고, 15분만 먹어도 116곳은 지각입니다.

아직 만드는 중입니다.

## 자료

| 무엇 | 어디서 |
|---|---|
| AI가 추천한 가게 | [GenRank.com](https://www.genrank.com) API v2, 2026년 12월 20일 주 "종로 카페 추천해 줘", "종로 맛집 추천해 줘" 등 |
| 가게 위치 | [소상공인시장진흥공단 상가(상권)정보](https://www.data.go.kr/data/15083033/fileData.do) 2026년 9월, [Overture Maps](https://overturemaps.org) 2026-12-16 |
| 걷는 길 | OpenStreetMap, Overture Maps |

- 걷는 시간은 실제 길을 따라 1분에 67m로 잽니다. 신호를 기다리는 시간은 뺐습니다.
- AI가 부른 이름 가운데 위치를 찾은 곳만 셉니다(약 66%). 어느 지점인지 모르면 뺍니다.

## 만들기

`cache/shops.zip`에 상가정보 파일을 받아 두고 차례로 돌립니다.

```sh
pip install pyarrow numpy scipy shapely
python tools/places.py && python tools/roads.py
python tools/locate.py && python tools/walk.py
python build.py && python -m unittest
```

결과는 `site/index.html` 한 장입니다. 코딩에는 Claude Code를 썼습니다.
