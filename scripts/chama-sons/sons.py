import sys; from mix import *
def estilhaco(m,t0,t1,n,v,seed):
    g=np.random.default_rng(seed); fs=[W('wood_cracking',i) for i in (1,2,3,4)]+[W('bfh1_wood_breaking',i) for i in (1,2)]
    for t in np.sort(g.uniform(t0,t1,n)): m.s(fs[g.integers(6)],t,v*g.uniform(.35,1),g.uniform(1.0,1.7),pan=g.uniform(-.6,.6),rev=.12,hp=500)
# --- toques: racha aos poucos
def bauToque1():
    m=Mix(.75); m.s(W('wood_hit',4),0,.8,.95); m.s('sfx100v2_wood_hit_02.ogg',0,.5,1.1); m.s(W('wood_cracking',2),.035,.75,.85,pan=.2); m.s(W('wood_cracking',3),.17,.7,1,pan=-.3); m.s(W('wood_cracking',1),.3,.5,1.15,pan=.4); estilhaco(m,.36,.5,3,.3,3); m.fim('bauToque1',.8)
def bauToque2():
    m=Mix(1.05); m.s(W('wood_slam',3),0,.8); m.s('sfx100v2_wood_hit_01.ogg',0,.6); m.s(W('wood_breaking',2),.02,.7,.95,pan=-.2); m.s(W('bfh1_wood_breaking',4),.12,.65,.9,pan=.3); m.s('creak2.ogg',.2,.4,1.25,dur=.45,hp=300); estilhaco(m,.16,.6,7,.36,5)
    m.s('bell_tree_scrape1.wav',.3,.16,1,dur=.7,fade=.5,rev=.5,ataque=.15); m.fim('bauToque2',.88)
def estouro(m):
    m.s(W('slam',2),0,.7); m.s(W('wood_slam',2),0,.6); m.s(W('wood_breaking',1),0,.9); m.s(W('bfh1_breaking',1),.015,.75,pan=.2); m.s(W('wood_breaking',2),.09,.6,.8,pan=-.3); m.s('metalLatch.ogg',.13,.45,.9); m.s('lock_open_01.ogg',.16,.3,1.1,dur=.35)
    estilhaco(m,.08,.55,10,.4,9); m.s(W('wood_falling',2),.42,.25,1.1,pan=.5,rev=.3); m.s(W('wood_falling',4),.6,.16,1.2,pan=-.5,rev=.3)
    m.s('creak1.ogg',.14,.4,1.5,dur=.3,hp=350)
def bauAbreA(): # orquestra: carrilhao sobe, "tcha-raaam"
    m=Mix(2.9); estouro(m); m.s('windchimes_fastAsc1.wav',.12,.35,1.0,dur=1.6,fade=.8,rev=.5)
    corre(m,'harpa',[60,64,67,72,76,79,84,88,91,96],.2,.035,.34,1.3)
    timp(m,43,.42,.5,.3); timp(m,48,.6,.9,1.6)
    for q in (67,72,76): nota(m,'tst',q,.42,.26,.16)
    for q,p in ((67,-.4),(72,-.1),(76,.2),(79,.4)): nota(m,'tsu',q,.6,.27,1.15,fade=.6,pan=p,rev=.4)
    nota(m,'tsu',84,.6,.2,1.15,fade=.6,rev=.4)
    for q in (60,67,76,84): nota(m,'vsu',q,.6,.24,1.8,fade=1.,ataque=.05,rev=.5)
    for i,q in enumerate((96,100,103,108)): nota(m,'glock',q,.6+i*.075,.22,1.6,pan=-.5+i*.33)
    m.s('tambourine_shake.wav',.6,.16,dur=.6,fade=.5); m.fim('bauAbreA',.92,.7)
def bauAbreB(): # festa: corridinha brincalhona e "ta-dá!"
    m=Mix(2.6); estouro(m)
    corre(m,'xilo',[79,81,84,86,88,91,93,96],.2,.045,.34,.6); corre(m,'marimba',[67,69,72,74,76,79,81,84],.2,.045,.4,.7)
    m.s('tambourine_shake.wav',.2,.2,dur=.4,ataque=.35)
    for t,d,v in ((.6,.14,.8),(.8,1.1,1)):
        for q in (60,67,72,76): nota(m,'vpz',q,t,.42*v,.9)
        for q in (72,76,79,84): nota(m,'tst',q,t,.24*v,.3 if d<.2 else .75,fade=.12 if d<.2 else .4)
        for q in (84,88,91,96): nota(m,'glock',q,t,.2*v,1.3); nota(m,'marimba',q-12,t,.24*v,.9)
        timp(m,43 if d<.2 else 48,t,.55*v,.35 if d<.2 else 1.2); m.s('tambourine_Down.wav',t,.3*v)
    corre(m,'glock',[96,100,103,108,112],.95,.07,.2,1.2); m.s('windchimes_asc1.wav',.8,.22,dur=1.5,fade=1,rev=.5); m.fim('bauAbreB',.92,.6)
def moedas(m,t,v):
    m.s('item_coins_04.ogg',t,.6*v,1.05,pan=-.2); m.s('item_coins_02.ogg',t+.08,.5*v,1.15,pan=.35); m.s('handleCoins.ogg',t+.22,.45*v,1,pan=-.4); m.s('item_coins_03.ogg',t+.42,.45*v,1.2,pan=.4)
def premio():
    m=Mix(2.0); moedas(m,0,1.25); corre(m,'glock',[84,88,91,96,100,103],.02,.075,.17,1.1); corre(m,'harpa',[60,67,72,76],.02,.075,.16,1.2); nota(m,'glock',108,.52,.15,1.2); m.fim('premio',.88,.5)
def premioRaro():
    m=Mix(3.2); moedas(m,0,.8); moedas(m,.62,.8)
    for t in (0,.13,.26):
        for q in (67,72,76): nota(m,'tst',q,t,.27,.13,fade=.04)
    for q,p in ((67,-.4),(72,-.1),(76,.2),(79,.4),(84,0)): nota(m,'tsu',q,.42,.27,1.5,fade=.8,pan=p,rev=.45)
    for q in (60,67,76,84): nota(m,'vsu',q,.42,.24,2.2,fade=1.3,ataque=.05,rev=.5)
    timp(m,43,0,.4,.3); timp(m,43,.26,.45,.25); timp(m,48,.42,.9,1.8); corre(m,'harpa',[60,64,67,72,76,79,84,88,91,96,100],.42,.04,.3,1.4)
    corre(m,'glock',[96,100,103,108,103,108,112],.6,.09,.2,1.3); m.s('windchimes_fastAsc1.wav',.42,.3,dur=2,fade=1.2,rev=.5); m.fim('premioRaro',.92,.8)
def mana(): # graos caem do ceu, enchem o cesto e pousam
    m=Mix(2.9); g=np.random.default_rng(4); esc=[72,74,76,79,79,84,86,88,91,91,96,98,100]
    m.s('windchimes_desc1.wav',0,.42,dur=1.5,fade=.9,rev=.5)
    ts=np.clip(np.linspace(0,1.02,17)+g.uniform(-.025,.025,17),0,2)
    for i,t in enumerate(ts):
        q=esc[int(np.clip(12-t*8.5+g.integers(-2,3),0,12))]; p=g.uniform(-.7,.7); nota(m,'glock' if i%2 else 'harpa',q+(12 if i%2 and q<84 else 0),t,g.uniform(.2,.34),1.,pan=p)
        m.s(f'shake{g.integers(1,5)}.wav',t,.13,g.uniform(.9,1.4),pan=p); m.s(W('item_gem',int(g.integers(2,4))),t+.01,.12,g.uniform(1.2,1.8),pan=p,hp=900)
    m.s('dropLeather.ogg',1.1,.35); corre(m,'harpa',[60,67,72,76,79,84],1.12,.03,.42,1.6)
    for q in (60,67,76): nota(m,'vsu',q,.95,.26,1.9,fade=1.1,ataque=.25,rev=.6)
    nota(m,'glock',96,1.3,.25,1.4); nota(m,'glock',103,1.4,.18,1.4); m.fim('mana',.88,.8)
def chama():
    m=Mix(3.0); m.s('spell_fire_04.ogg',0,.75,.85,rev=.2); m.s('spell_fire_07.ogg',.05,.5,.9); m.s('susp_hit_softmall_roll2_cresc.wav',0,.0)
    timp(m,43,.0,.35,.4); timp(m,48,.5,.8,1.7); corre(m,'harpa',[55,60,64,67,72,76,79,84,88],.18,.04,.36,1.5)
    for q in (60,64,67,72,79): nota(m,'vsu',q,.3,.28,2.5,fade=1.5,ataque=.25,rev=.5)
    for q in (72,76,79): nota(m,'tsu',q,.5,.17,1.2,fade=.8,ataque=.08,rev=.5)
    corre(m,'glock',[84,91,96,100],.52,.11,.24,1.5); m.s('windchimes_asc1.wav',.4,.2,dur=1.8,fade=1.2,rev=.5); m.s('spell_fire_03.ogg',.6,.22,.9); m.fim('chama',.9,.9)
def conquista():
    m=Mix(3.3); mel=((67,0,.15),(72,.17,.15),(76,.34,.15),(79,.51,.3),(76,.8,.13),(84,.95,1.5))
    for q,t,d in mel:
        nota(m,'tsu' if d>1 else 'tst',q,t,.42,d+.05,fade=.9 if d>1 else .06,rev=.4); nota(m,'glock',q+12,t,.22,1.2); nota(m,'vpz',q-12,t,.3,.6)
    for q in (60,67,72,76,79): nota(m,'tsu',q,.95,.17,1.4,fade=.8,rev=.45); nota(m,'vsu',q,.95,.17,2.2,fade=1.3,ataque=.04,rev=.5)
    timp(m,43,.51,.5,.45); timp(m,43,.8,.4,.2); timp(m,48,.95,.95,1.7); corre(m,'harpa',[60,64,67,72,76,79,84,88,91,96],.95,.035,.26,1.4); m.s('windchimes_fastAsc1.wav',.95,.25,dur=2,fade=1.2,rev=.5); m.s('tambourine_shake.wav',.95,.15,dur=.9,fade=.8); m.fim('conquista',.92,.8)
def passo():
    m=Mix(1.5); corre(m,'harpa',[67,72,76,84],0,.06,.5,1.2); corre(m,'marimba',[72,79,84],0,.09,.35,.7); nota(m,'glock',96,.2,.3,1.1); nota(m,'glock',103,.27,.18,1.1); m.fim('passo',.78,.5)
def certo():
    m=Mix(1.2); corre(m,'marimba',[76,79,84],0,.07,.5,.6); corre(m,'glock',[88,91,96],0,.07,.3,.9); m.s('tambourine_Down.wav',.14,.25); m.fim('certo',.78,.4)
def errado():
    m=Mix(.9); nota(m,'vpz',64,0,.5,.5); nota(m,'marimba',64,0,.45,.5); nota(m,'vpz',60,.16,.5,.6); nota(m,'marimba',60,.16,.45,.6); m.s(W('wood_hit',7),.16,.2); m.fim('errado',.65,.3)
def compra():
    m=Mix(1.5); m.s('item_coins_01.ogg',0,.9,1); m.s('handleCoins.ogg',.05,.9); m.s('item_coins_03.ogg',.25,.7,1.1,pan=.3); corre(m,'marimba',[72,79],.2,.1,.2,.6); nota(m,'glock',96,.32,.2,1.1); nota(m,'glock',100,.4,.15,1.1); m.fim('compra',.82,.5)
# --- botao laranja: estouro de bolha, sem nota musical (estilos com nota foram recusados)
def _pop(f0,f1,dur,curva=.35):
    t=np.arange(int(SR*dur))/SR; f=f0+(f1-f0)*(t/dur)**curva
    return np.sin(2*np.pi*np.cumsum(f)/SR)*np.minimum(1,t/.002)*np.exp(-t/dur*5.5)
def botao():
    m=Mix(.24); m.por(_pop(260,760,.09),0,.8,rev=.04,fade=.01); m.por(_pop(480,1300,.07),.07,.55,rev=.04,fade=.01)
    m.s('plop_01.ogg',0,.45,1.1,rev=.04,dur=.08); m.fim('botao',.46,.24*.35,1.05)
# --- virada da liga
I['cel']=banco(r'susvib_([A-G])(\d)_v1_1',24); I['piz']=banco(r'pizzT_([A-G])(\d)_v2',24)
def ligaSubiu():  # vitoria: a chama sobe, rufo cresce e a fanfarra chega
    m=Mix(4.0); m.s('Timpani3_Roll_v5_rr1_Sum.wav',0,.4,dur=.95,fade=.15,ataque=.7); m.s('susp_hit_softmall_roll2_cresc.wav',0,.3,dur=1.0,fade=.2,ataque=.6)
    m.s('spell_fire_04.ogg',.1,.45,.9); corre(m,'harpa',[55,60,64,67,72,76,79,84,88,91],.3,.06,.36,1.3); corre(m,'glock',[84,88,91,96],.65,.08,.16,.9)
    for t,qs in ((.95,(67,72,76)),(1.1,(67,72,76)),(1.25,(72,76,79))):
        for q in qs: nota(m,'tst',q,t,.3,.14,fade=.05)
        nota(m,'vpz',60,t,.3,.4)
    for q,p in ((67,-.4),(72,-.15),(76,.15),(79,.4),(84,0)): nota(m,'tsu',q,1.45,.28,1.6,fade=.9,pan=p,rev=.45)
    for q in (48,55,60,67,72,76,84): nota(m,'vsu',q,1.45,.2,2.4,fade=1.4,ataque=.04,rev=.5)
    timp(m,43,.95,.5,.3); timp(m,43,1.25,.5,.25); timp(m,48,1.45,1,1.9)
    corre(m,'glock',[96,100,103,108,112],1.6,.09,.2,1.4); m.s('windchimes_fastAsc1.wav',1.45,.3,dur=2,fade=1.2,rev=.5); m.s('tambourine_shake.wav',1.45,.16,dur=.9,fade=.8); m.fim('ligaSubiu',.92,.9)
def ligaDesceu():  # leve: tres passinhos para baixo, "ahh..."
    m=Mix(2.6)
    for q,t,v in ((67,0,1),(63,.28,.95),(60,.56,.9)):
        nota(m,'vpz',q,t,.45*v,.6); nota(m,'marimba',q,t,.4*v,.7); nota(m,'piz',q-12,t,.4*v,.6)
    for q in (43,50,55,59): nota(m,'cel' if q<52 else 'vsu',q,.92,.26,1.5,fade=1.0,ataque=.08,rev=.45)
    nota(m,'marimba',55,.92,.45,1.1); nota(m,'harpa',59,.95,.35,1.4); m.fim('ligaDesceu',.7,.8)
def ligaFicou():  # chama acesa: sopro de fogo e dois toques calmos
    m=Mix(2.0); m.s('spell_fire_07.ogg',0,.5,.95,dur=.8,fade=.5)
    for qs,t in (((60,67),.12),((64,72),.42)):
        for q in qs: nota(m,'vpz',q,t,.4,.7); nota(m,'marimba',q+12,t,.3,.8)
    nota(m,'harpa',79,.6,.3,1.3); nota(m,'glock',84,.62,.12,1.1); m.fim('ligaFicou',.7,.6)
# --- reacoes da Comunidade
def _corpo(f,dur):
    t=np.arange(int(SR*dur))/SR
    return np.sin(2*np.pi*np.cumsum(f*(1+.5*np.exp(-t/.02)))/SR)*np.minimum(1,t/.006)*np.exp(-t/dur*5)
def aquecer():  # bolha de fogo: a Bolha do botao com uma faisca atras
    m=Mix(.5); m.por(_pop(260,900,.1),0,.7,rev=.05,fade=.01); m.s('spell_fire_06.ogg',.05,.75,1.35,dur=.36,fade=.28,hp=350); m.por(_pop(520,1300,.06),.09,.35,rev=.05,fade=.01); m.fim('aquecer',.55,.2,1.1)
def amem():  # maos se juntando: dois toques macios
    m=Mix(.7); m.s('dropLeather.ogg',0,.5,1.25,dur=.14,hp=250,lp=6000,rev=.2); m.por(_corpo(620,.13),0,.35,rev=.25); m.s('dropLeather.ogg',.13,.65,1.05,dur=.2,hp=220,lp=5500,rev=.25); m.por(_corpo(480,.24),.13,.45,rev=.35); m.fim('amem',.55,.3,1.05)
for f in (sys.argv[1:] or 'bauToque1 bauToque2 bauAbreA bauAbreB premio premioRaro mana chama conquista passo certo errado compra botao ligaSubiu ligaDesceu ligaFicou aquecer amem'.split()): globals()[f]()
