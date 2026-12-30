import random,math,wave,array
random.seed(3)
rate=48000
out=[0.]*(30*rate)
def tap(t,f,d,g,slide=0,noise=.18):
 for i in range(int(d*rate)):
  s=i/rate
  out[int(t*rate)+i]+=g*math.exp(-5*s/d)*(math.sin(6.283*(f*s+slide*s*s))*(1-noise)+random.uniform(-1,1)*noise)
for j in range(14):tap(6+j*.5,1450 if j%2 else 970,.074,.24)
for j in range(8):tap(13+j*.22,1230,.068,.31)
for t in [2.7,8,10.12,12.24,15.04,16.98,18.6,21.57,23.2,25.1,27.7]:
 tap(t,370,.15,.53,-500,.48);tap(t+.02,815,.08,.25)
for j in range(4):tap(15.1+j*.088,1600 if j%2 else 370,.19,.38,-5700 if j%2 else 5000,.46)
with wave.open('/tmp/chessfilm/fx.wav','wb') as w:
 w.setparams((1,2,rate,0,'NONE',''));w.writeframes(array.array('h',[int(max(-1,min(1,x))*30000) for x in out]).tobytes())
