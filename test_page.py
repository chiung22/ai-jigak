import json,math,unittest
import build
D=json.load(open('data/late.json',encoding='utf-8'))
late=lambda p,T,meal:math.ceil(2*p[5]/67+(meal if p[1] else 15)+3-T)
class T(unittest.TestCase):
    def test_built(self): self.assertEqual(open('site/index.html',encoding='utf-8').read(),build.page())
    def test_road_not_shorter_than_straight(self):
        for o in D:
            for p in o['p']: self.assertGreaterEqual(p[5]+2,math.hypot(p[2],p[3]),(o['st'],p[0]))
    def test_no_duplicates(self):
        for o in D: self.assertEqual(len(o['p']),len({(p[0],p[2],p[3]) for p in o['p']}),o['st'])
    def test_headline(self): # README에 적은 숫자
        f=[p for o in D for p in o['p'] if p[1]]; self.assertEqual((len(f),sum(late(p,35,30)>0 for p in f),sum(late(p,35,15)>0 for p in f)),(262,262,116))
if __name__=='__main__': unittest.main()
