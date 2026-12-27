"""src.html에 data/late.json을 넣어 site/index.html을 만든다."""
import json
def page():
    t=open('src.html',encoding='utf-8').read(); assert t.count('/*DATA*/')==1
    return t.replace('/*DATA*/',json.dumps(json.load(open('data/late.json',encoding='utf-8')),ensure_ascii=False,separators=(',',':')).replace('<','\\u003c'))
if __name__=='__main__': open('site/index.html','w',encoding='utf-8').write(page())
