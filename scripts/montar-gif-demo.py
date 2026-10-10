"""Monta o GIF da página inicial a partir dos quadros gravados por e2e/demo.spec.ts.
Uso: python3 scripts/montar-gif-demo.py <pasta-dos-quadros> src/assets/demo-selecao.gif
Também salva o último quadro em PNG, usado quando o sistema pede menos movimento."""
import json, sys
from PIL import Image, ImageChops
d, saida = sys.argv[1], sys.argv[2]
frames = json.load(open(f'{d}/frames.json'))
# Recorte a partir do canto da folha (gravado pelo spec): um pouco da mesa em volta.
folha = json.load(open(f'{d}/caixa.json'))
fx, fy = round(folha['x']), round(folha['y'])
caixa = (fx - 20, fy - 20, fx + 760, fy + 400)
imgs, durs = [], []
for i, f in enumerate(frames):
    im = Image.open(f"{d}/{f['arq']}").convert('RGB').crop(caixa)
    dur = (frames[i + 1]['t'] - f['t']) * 1000 if i + 1 < len(frames) else 1700
    # junta frames iguais (só o tempo conta)
    if imgs and not ImageChops.difference(im, imgs[-1]).getbbox():
        durs[-1] += dur
        continue
    imgs.append(im); durs.append(dur)
durs[0] = max(durs[0], 500)
durs = [max(20, round(x / 10) * 10) for x in durs]
pal = [im.quantize(colors=64, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE) for im in imgs]
pal[0].save(saida, save_all=True, append_images=pal[1:], duration=durs, loop=0, optimize=True, disposal=1)
imgs[-1].save(saida.replace('.gif', '-final.png'), optimize=True)
print(len(imgs), 'frames', sum(durs) / 1000, 's')
