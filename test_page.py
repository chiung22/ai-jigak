import json,math,re,unittest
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
        N=json.load(open('data/names.json',encoding='utf-8'))['areas']; k=lambda s:re.sub(r'\[\d+\]|\s','',build.html.unescape(s))
        for o in D:
            for p in o['p']:
                if p[7]: self.assertTrue(any(k(p[7][1].rstrip('…')) in k(t) for g in N[o['slug']]['names'] if g[3]==p[8] for t in g[2].values()),p[0])
    def test_no_key(self):
        for f in build.files().values(): self.assertNotRegex(f,'Bearer|GENRANK_API_KEY')
if __name__=='__main__': unittest.main()
