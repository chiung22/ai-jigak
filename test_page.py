import json,math,re,unittest,urllib.parse
import build
D=build.D['areas']
class T(unittest.TestCase):
    def test_built(self):
        for f,t in build.files().items():
            with open('site/'+f,encoding='utf-8') as h: self.assertEqual(h.read(),t,f)
    def test_enough(self): # 자료가 반쯤 빈 채로 올라가지 않게
        self.assertEqual({o['slug'] for o in D},set(build.AT))
        for o in D: self.assertGreaterEqual(len(o['p']),20,o['st']); self.assertTrue(all(any(p[1]==k for p in o['p']) for k in(0,1)),o['st'])
    def test_road_not_shorter_than_straight(self):
        for o in D:
            for p in o['p']: self.assertGreaterEqual(p[5]+2,math.hypot(p[2],p[3]),(o['st'],p[0]))
    def test_no_duplicates(self):
        for o in D: self.assertEqual(len(o['p']),len({p[8]+str(p[1]) for p in o['p']}),o['st'])
    def test_quotes_are_real(self): # AI 말은 받은 답에 있는 그대로다
        with open('data/names.json',encoding='utf-8') as f: N=json.load(f)['areas']
        k=lambda s:re.sub(r'\[\d+\]|\s','',build.html.unescape(s))
        for o in D:
            for p in o['p']:
                if p[7]: self.assertTrue(any(k(p[7][1].rstrip('…')) in k(t) for g in N[o['slug']]['names'] if g[3]==p[8] for t in g[2].values()),p[0])
    def test_no_key(self):
        for f in build.files().values(): self.assertNotRegex(f,'Bearer|GENRANK_API_KEY')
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
                target='index.html' if u=='' else (u+'index.html' if u.endswith('/') else u+'/index.html')
                self.assertIn(target,paths,f'깨진 내부 링크 {k} -> {href}')
if __name__=='__main__': unittest.main()
