from pathlib import Path
import sys, subprocess, wave, math
import numpy as np
from PIL import Image, ImageDraw
import xml.etree.ElementTree as E

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / 'dependencies'))
import imageio_ffmpeg
FF = imageio_ffmpeg.get_ffmpeg_exe()
ASSETS = ROOT / 'midias'
ASSETS.mkdir(exist_ok=True)
FPS, N, SR = 60, 120, 48000
PLUM, IVORY = (38,28,53), (245,241,234)
src = Image.open(ROOT / 'logo_extraida_0.png').convert('RGB')
boxes = {'SIM':(480,80,900,251), 'SALA':(480,253,943,400),
         'BIM':(480,408,907,578), 'SIMBOLO':(913,440,1048,576),
         'DESCRITOR':(485,600,1055,636)}
starts = {'SIM':0., 'SALA':.35, 'BIM':.70, 'SIMBOLO':.70, 'DESCRITOR':.90}
ends = {'SIM':.35, 'SALA':.70, 'BIM':1.10, 'SIMBOLO':1.10, 'DESCRITOR':1.10}
logos = {}
for name, box in boxes.items():
    rgb = np.array(src.crop(box)).astype(float)
    lum = rgb.mean(axis=2)
    alpha = np.uint8(np.clip((200-lum)/150,0,1)*255)
    a = np.empty((*alpha.shape,4), dtype=np.uint8)
    a[:,:,:3] = IVORY
    a[:,:,3] = alpha
    logos[name] = Image.fromarray(a)
    logos[name].save(ASSETS / (name+'.png'))

def layer(name, frame, size):
    w,h = size
    scale = 1.12 if w>h else 1.18
    ox,oy = int((w-575*scale)/2), int((h-556*scale)/2)-(65 if h>w else 0)
    x,y,_,_ = boxes[name]
    im = logos[name].resize((round(logos[name].width*scale),round(logos[name].height*scale)),Image.Resampling.LANCZOS)
    p = max(0,min(1,(frame/FPS-starts[name])/(ends[name]-starts[name])))
    q = 1-(1-p)**3
    mask = Image.new('L',im.size,0)
    if name=='SIMBOLO':
        d=ImageDraw.Draw(mask); cx,cy=im.width/2,im.height/2
        r=math.hypot(cx,cy)*q
        if p>0: d.ellipse((cx-r,cy-r,cx+r,cy+r),fill=255)
    elif name=='DESCRITOR':
        mask.paste(round(q*255),(0,0,*im.size))
    elif p>0:
        mask.paste(255,(0,im.height-round(im.height*q),im.width,im.height))
    im.putalpha(Image.fromarray(np.uint8(np.array(im.getchannel('A'),dtype=float)*np.array(mask)/255)))
    canvas=Image.new('RGBA',size)
    canvas.alpha_composite(im,(ox+round((x-480)*scale),oy+round((y-80)*scale)))
    return canvas

# Original three-note plucked sound, synthesized locally; no third-party recording.
t=np.arange(SR*2)/SR
audio=np.zeros((len(t),2))
for start,freq,pan in [(0.,261.6256,-.18),(.35,329.6276,0),(.70,391.9954,.18)]:
    u=t-start
    z=np.maximum(u,0)
    tone=sum((1/k**1.8)*np.sin(2*np.pi*freq*k*z)*np.exp(-z*(3.3+k*.5)) for k in range(1,7))
    tone*=np.minimum(z/.006,1)*(u>=0)
    for delay,gain in [(0,1),(.065,.10),(.13,.045)]:
        shift=round(delay*SR)
        v=np.roll(tone,shift)*gain
        if shift:v[:shift]=0
        audio[:,0]+=v*(1-pan)*.5
        audio[:,1]+=v*(1+pan)*.5
audio*=np.minimum((2-t)/.12,1)[:,None]
audio*=10**(-9/20)/np.max(np.abs(audio))
with wave.open(str(ASSETS/'assinatura_sonora.wav'),'wb') as f:
    f.setnchannels(2);f.setsampwidth(2);f.setframerate(SR);f.writeframes(np.int16(audio*32767).tobytes())

def writer(path,size,alpha=False,sound=False):
    args=[FF,'-y','-v','error','-f','rawvideo','-pix_fmt','rgba' if alpha else 'rgb24','-s',f'{size[0]}x{size[1]}','-r',str(FPS),'-i','pipe:0']
    if sound:args+=['-i',str(ASSETS/'assinatura_sonora.wav')]
    if alpha:args+=['-c:v','prores_ks','-profile:v','4','-pix_fmt','yuva444p10le','-threads','4']
    else:args+=['-c:v','libx264','-crf','17','-preset','fast','-pix_fmt','yuv420p','-movflags','+faststart']
    if sound:args+=['-c:a','aac','-b:a','256k']
    args+=['-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709',str(path)]
    return subprocess.Popen(args,stdin=subprocess.PIPE)

for label,size in [('horizontal',(1920,1080)),('vertical',(1080,1920))]:
    print('Renderizando',label,flush=True)
    enc=writer(ROOT/f'vinheta_{label}.mp4',size,sound=True)
    contacts=[]
    for frame in range(N):
        comp=Image.new('RGBA',size,PLUM+(255,))
        for name in boxes:comp.alpha_composite(layer(name,frame,size))
        enc.stdin.write(comp.convert('RGB').tobytes())
        if frame in [0,12,30,51,66,119] and label=='horizontal':contacts.append(comp.convert('RGB').resize((640,360)))
        if frame==119:comp.convert('RGB').save(ROOT/f'assinatura_estatica_{label}.png')
    enc.stdin.close()
    assert enc.wait()==0
    if contacts:
        sheet=Image.new('RGB',(1280,1080),PLUM)
        for i,im in enumerate(contacts):sheet.paste(im,((i%2)*640,(i//2)*360))
        sheet.save(ROOT/'conferencia.png')

size=(1920,1080)
Image.new('RGB',size,PLUM).save(ASSETS/'FUNDO.png')
for name in boxes:
    print('Camada Premiere:',name,flush=True)
    enc=writer(ASSETS/f'{name}.mov',size,alpha=True)
    for frame in range(N):enc.stdin.write(layer(name,frame,size).tobytes())
    enc.stdin.close();assert enc.wait()==0

def sub(parent,tag,value=None,**attrs):
    node=E.SubElement(parent,tag,attrs)
    if value is not None:node.text=str(value)
    return node
def rate(node):
    r=sub(node,'rate');sub(r,'timebase',FPS);sub(r,'ntsc','FALSE')
def sample(node):
    sub(node,'width',1920);sub(node,'height',1080);sub(node,'anamorphic','FALSE');sub(node,'pixelaspectratio','square');sub(node,'fielddominance','none');rate(node)
root=E.Element('xmeml',version='4')
project=sub(root,'project');sub(project,'name','SIM SALA BIM - Vinheta');children=sub(project,'children')
seq=sub(children,'sequence',id='seq-main');sub(seq,'name','SIM SALA BIM - 2s - 1080p60');sub(seq,'duration',N);rate(seq)
tc=sub(seq,'timecode');rate(tc);sub(tc,'string','00:00:00:00');sub(tc,'frame',0);sub(tc,'displayformat','NDF')
media=sub(seq,'media');video=sub(media,'video');sample(sub(sub(video,'format'),'samplecharacteristics'))
for i,name in enumerate(['FUNDO']+list(boxes)):
    tr=sub(video,'track');clip=sub(tr,'clipitem',id=f'clip-{i}');sub(clip,'name',name);sub(clip,'enabled','TRUE');sub(clip,'duration',N);rate(clip)
    for tag,val in [('start',0),('end',N),('in',0),('out',N)]:sub(clip,tag,val)
    sub(clip,'alphatype','straight')
    path=ASSETS/(name+('.png' if name=='FUNDO' else '.mov'))
    f=sub(clip,'file',id=f'file-{i}');sub(f,'name',path.name);sub(f,'pathurl',path.as_uri());rate(f);sub(f,'duration',N)
    if name=='FUNDO':sub(f,'stillframe','TRUE')
    fm=sub(f,'media');sample(sub(sub(fm,'video'),'samplecharacteristics'))
    st=sub(clip,'sourcetrack');sub(st,'mediatype','video');sub(st,'trackindex',1)
    sub(tr,'enabled','TRUE');sub(tr,'locked','FALSE')
au=sub(media,'audio');sub(au,'numOutputChannels',2)
ac=sub(sub(au,'format'),'samplecharacteristics');sub(ac,'depth',16);sub(ac,'samplerate',SR)
for channel in (1,2):
    tr=sub(au,'track');clip=sub(tr,'clipitem',id=f'audio-{channel}');sub(clip,'name','Assinatura sonora original');sub(clip,'enabled','TRUE');sub(clip,'duration',N);rate(clip)
    for tag,val in [('start',0),('end',N),('in',0),('out',N)]:sub(clip,tag,val)
    f=sub(clip,'file',id='sound')
    if channel==1:
        sub(f,'name','assinatura_sonora.wav');sub(f,'pathurl',(ASSETS/'assinatura_sonora.wav').as_uri());rate(f);sub(f,'duration',N)
        a=sub(sub(f,'media'),'audio');sc=sub(a,'samplecharacteristics');sub(sc,'depth',16);sub(sc,'samplerate',SR);sub(a,'channelcount',2)
    st=sub(clip,'sourcetrack');sub(st,'mediatype','audio');sub(st,'trackindex',channel)
    sub(tr,'enabled','TRUE');sub(tr,'locked','FALSE')
E.indent(root)
(ROOT/'Importar_no_Premiere.xml').write_bytes(b'<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE xmeml>\n'+E.tostring(root,encoding='utf-8'))
(ROOT/'LEIA-ME.txt').write_text('''SIM SALA BIM | Vinheta de marca

ENTREGAS
vinheta_horizontal.mp4: 1920 x 1080, 60 fps, 2 segundos, H.264 + AAC.
vinheta_vertical.mp4: 1080 x 1920, mesma cadência e áudio.
assinatura_estatica_*.png: alternativa sem movimento.

PREMIERE
No Premiere, use Arquivo > Importar e selecione Importar_no_Premiere.xml.
A sequência contém fundo, SIM, SALA, BIM, símbolo e descritor em faixas
separadas, além do áudio. Salve o projeto como .prproj após importar.
Mantenha a pasta midias junto dos arquivos. Se mover a pasta, use Vincular mídia.
As máscaras estão renderizadas em ProRes 4444 com transparência. É possível
ajustar cortes, posição e áudio no Premiere; a curva interna de revelação
é alterada pelo script criar_vinheta.py, não por keyframes nativos.
XML validado estruturalmente; importação no Premiere não testada nesta sessão.
Não foi criado nem salvo um projeto nativo .prproj dentro do aplicativo.

DIREÇÃO
Manual fornecido, páginas 5, 11 e 13: ameixa #261C35, marfim #F5F1EA;
SIM 0–0,35 s; SALA 0,35–0,70 s; BIM e símbolo 0,70–1,10 s;
pausa de leitura até 2 s. Sem fade final para permitir corte para o conteúdo.
Três notas sintetizadas originalmente, com timbre dedilhado suave.
Logo extraída da imagem do PDF, sem redigitar o lettering. Fundo removido
e cor uniformizada. O manual identifica essas imagens como conceituais;
o vetor final da marca não foi fornecido.
''',encoding='utf-8')
print('Concluído.',flush=True)
