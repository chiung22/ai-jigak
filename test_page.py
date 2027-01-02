import json,math,re,unittest,urllib.parse
import build
D=build.D['areas']
AREAS_RE=re.compile(r'성수|강남|종로|을지로|신촌|건대|서면|해운대|부산|잠실|홍대|이태원|여의도|서울대입구|노원|고속터미널|고터|반포|본점|직영점|역점|\d+호점|점$')
def base_key(name):
    s=re.split(r'\s*\(',name)[0]
    s=re.sub(r'[^0-9a-z가-힣]','',s.lower())
    return AREAS_RE.sub('',s) or re.sub(r'[^0-9a-z가-힣]','',name.lower())

class T(unittest.TestCase):
    def test_built(self):
        for f,t in build.files().items():
            with open('site/'+f,encoding='utf-8') as h: self.assertEqual(h.read(),t,f)
    def test_enough(self): # 자료가 반쯤 빈 채로 올라가지 않게
        self.assertEqual({o['slug'] for o in D},set(build.AT))
        for o in build.ALL: self.assertGreaterEqual(len(o['p']),10,o['st']); self.assertTrue(all(any(p[1]==k for p in o['p']) for k in(0,1)),o['st'])
    def test_shops_everywhere(self): # 약속 장소가 어디든 쓰는 가게 목록: 겹치지 않고, 자세히 쪽이 있고, 길 조각 위에 있다
        F=build.files();S=json.loads(F['shops.json'])['s'];self.assertEqual(len(S),len({x[6] for x in S}));self.assertGreaterEqual(len(S),500)
        with open('site/map/index.json') as h: M={f'{i}_{j}' for i,J in json.load(h).items() for j in J}
        for x in S:
            if x[7]: self.assertIn(f'{x[8]}/shop/{x[7]}/index.html',F)
        self.assertGreaterEqual(sum(f'{math.floor(x[2]/.02)}_{math.floor(x[3]/.025)}' in M for x in S)/len(S),.97)
    def test_road_not_shorter_than_straight(self):
        for o in D:
            for p in o['p']: self.assertGreaterEqual(p[5]+2,math.hypot(p[2],p[3]),(o['st'],p[0]))
    def test_no_duplicates(self):
        for o in D:
            self.assertEqual(len(o['p']),len({p[8]+str(p[1]) for p in o['p']}),o['st'])
            ps=o['p']
            for i in range(len(ps)):
                for j in range(i+1,len(ps)):
                    if math.hypot(ps[i][2]-ps[j][2],ps[i][3]-ps[j][3])<=30:
                        a,b=base_key(ps[i][0]),base_key(ps[j][0])
                        self.assertFalse(a==b or (ps[i][1]==ps[j][1] and len(a)>=2 and len(b)>=2 and (a in b or b in a)),f'중복 가게: {o["st"]} {ps[i][0]} / {ps[j][0]}')
    def test_no_false_late_when_on_time(self): # 제시간에 도착할 수 있는 곳을 지각으로 찍지 않는다
        for o in D:
            for p in o['p']:
                stay=30 if p[1] else 15
                if 2*p[5]/67+stay<=35: self.assertLessEqual(build.late(p,35,30),0,(o['st'],p[0]))
    def test_quotes_are_real(self): # AI 말은 받은 답에 있는 그대로다
        with open('data/names.json',encoding='utf-8') as f: N=json.load(f)['areas']
        k=lambda s:re.sub(r'\[\d+\]|\s','',build.html.unescape(s))
        for o in D:
            for p in o['p']:
                if p[7]: self.assertTrue(any(k(p[7][1].rstrip('…')) in k(t) for g in N[o['slug']]['names'] for t in g[2].values()),p[0])
    def test_no_key_and_no_accent_bar(self):
        for f,v in build.files().items():
            self.assertNotRegex(v,'Bearer|GENRANK_API_KEY')
            if f.endswith('.html'):
                self.assertNotIn('border-left:4px solid',v,f)
    def test_seo_and_source(self): # 모든 HTML에 고유 제목·설명·canonical·OG·출처·측정 주
        F=build.files()
        htmls={k:v for k,v in F.items() if k.endswith('.html') and k!='404.html'}
        self.assertGreaterEqual(len(htmls),400)
        titles,canons=set(),set()
        for k,v in htmls.items():
            t=re.findall(r'<title>([^<]+)</title>',v); d=re.findall(r'<meta name="description" content="([^"]+)"',v)
            c=re.findall(r'<link rel="canonical" href="([^"]+)"',v); og=re.findall(r'<meta property="og:image" content="([^"]+)"',v)
            self.assertEqual(len(t),1,k); self.assertEqual(len(d),1,k); self.assertEqual(len(c),1,k); self.assertEqual(len(og),1,k)
            self.assertNotIn('noindex',v,k)
            self.assertIn('출처:',v,k); self.assertIn('GenRank.com',v,k)
            self.assertIn(build.WEEK_SHORT,v,k)
            self.assertNotIn(t[0],titles,f'중복 제목: {k} -> {t[0]}'); titles.add(t[0])
            self.assertNotIn(c[0],canons,f'중복 canonical: {k} -> {c[0]}'); canons.add(c[0])
        sm=F['sitemap.xml']
        locs=re.findall(r'<loc>([^<]+)</loc>',sm)
        self.assertEqual(len(locs),len(htmls))
        self.assertEqual(set(locs),canons)
    def test_internal_links(self): # 내부 링크가 전부 실제 생성된 페이지로 이어진다
        F=build.files()
        paths=set(F.keys())
        for k,v in F.items():
            if not k.endswith('.html'): continue
            body=re.sub(r'<script>.*?</script>','',v,flags=re.S)
            for href in re.findall(r'href="(/[^"#?]*)"',body):
                if href.startswith('/og/') or href=='/icon.svg': continue
                u=urllib.parse.unquote(href).lstrip('/')
                target='index.html' if u=='' else (u if u in paths else (u+'index.html' if u.endswith('/') else u+'/index.html'))
                self.assertIn(target,paths,f'깨진 내부 링크 {k} -> {href}')
    def test_share_never_overstates(self): # 주가 바뀌어 비율이 달라져도 문장이 맞는다
        for k,n,w in ((151,412,'세 곳 중 한 곳 넘게'),(1,3,'세 곳 중 한 곳은'),(200,400,'두 곳 중 한 곳은'),(260,400,'다섯 곳 중 세 곳 넘게'),(3,400,'400곳 중 3곳은'),(0,400,'400곳 중 0곳은'),(400,400,'400곳 중 400곳은')):
            self.assertEqual(build.share(k,n),w)
    def test_late_counts_match_data(self): # 첫 화면의 'n분 전이면 몇 곳 지각'을 원본에서 따로 세어 맞춘다
        with open('data/late.json',encoding='utf-8') as f: A=json.load(f)['areas'][:8]
        ds=[p for a in A for p in a['p'] if p[1]]
        for T in (60,45,35): self.assertEqual(build.meals(T)[:2],(sum(p[5]*2/67+30>T for p in ds),len(ds)))
        self.assertIn(build.LATE,build.files()['index.html'])
    def test_readme_matches_page(self):
        with open('README.md',encoding='utf-8') as f: t=f.read()
        self.assertEqual(t,build.readme(t))
        self.assertLess(len(t),5900) # 길면 뒤쪽을 못 읽는 곳이 있다. 넘치면 docs/DETAILS.md로 옮긴다
    def test_model_stats_and_worst_match_data(self):
        self.assertEqual(len(build.MS),6)
        self.assertEqual(len(build.WT),5)
        idx=build.files()['index.html']
        self.assertIn(build.WT[0]['p'][0],idx)
        r=build.files()['report/index.html']; self.assertIn(build.MS[0]['name'],r); self.assertIn('어느 AI 말을 들으면 제일 지각할까?',r)
    def test_first_scene(self): # 첫 HTML에 AI 말과 친구의 말이 들어 있고, AI 말은 받은 답 그대로다. 몇 분 늦는지는 해 보기 전에 말하지 않는다
        F=build.files()
        for o in D:
            v=F[f"{build.AT[o['slug']]}/index.html"]; p=build.scene(o)
            if not p: self.assertIn('<section id="trip" hidden',v); continue
            l=build.late(p); q=build.line_of(p) or p[7][1]; h=v[v.index('<section id="trip"'):v.index('id="big"')]
            self.assertIn(re.sub(r'\[\d+\]','',q),re.sub(r'\[\d+\]','',p[7][1]),o['st'])
            for x in (build.e(p[0]),build.e(p[7][0]),build.e(q),'몇 분 지각?','나 아직 집이야'): self.assertIn(x,h,o['st'])
            self.assertNotIn(build.badge(l),h,o['st'])
        # 아래 예시 목록도 「가 보기」가 묻는 가게의 답을 먼저 말하지 않는다
        for o in build.AREAS:
            p=build.scene(o)
            if p: self.assertNotIn(f'data-go="{build.e(p[9])}"',build.example(o))
    def test_told(self): # 걷는 시간이나 거리를 적은 문장만 센다
        for t in ('도보 5분','걸어서 약 7분','258m 거리','역에서 5분 거리','도보 3~5분','도보로 약 10 분','서면역 5분 이재모','2번 출구에서 3분'): self.assertTrue(build.TOLD.search(t),t)
        for t in ('24시간 운영','15,000원','1975년부터','30분 웨이팅','주차 2시간 무료','거리 분위기가 좋아요','강남역 11번 출구','신촌역 24시간'): self.assertFalse(build.TOLD.search(t),t)
        n,k=build.told(); self.assertGreater(n,300); self.assertIn(f'{n}줄 중 걷는 시간이나 거리도 함께 적은 건 {k}줄',build.files()['index.html'])
    def test_new_here(self): # 새로 뜬 곳은 지난주 목록에 없던 가게다
        for o in D:
            old=set(build.LAST['areas'].get(o['slug'],())); new=build.new_here(o); by={p[8]:p[0] for p in o['p']}
            self.assertFalse({by[s] for s in new}&old,o['st'])
            if not old or build.LAST['week']==build.D['week']: self.assertEqual(new,[])
    def test_shop_genrank_links_and_assets(self):
        F=build.files()
        self.assertIn('showStatus',F['app.js'][:1500])
        self.assertIn('fetchJsonWithTimeout',F['app.js'][:1500])
        for k in ('index.html','cafe/index.html','dining/index.html','q/places-dining--seoul-gangnam/index.html'):
            self.assertIn('https://www.genrank.com/ko-kr/e/',F[k],k)
            self.assertIn('https://www.genrank.com/ko-kr/q/',F[k],k)
        self.assertIn('/og/cafe.png',F['cafe/index.html'])
        self.assertIn('/og/dining.png',F['dining/index.html'])
        self.assertIn('/og/report.png',F['report/index.html'])
if __name__=='__main__': unittest.main()
