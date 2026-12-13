"""Monta a demonstração da página inicial a partir dos quadros gravados por e2e/demo.spec.ts.
Uso: python3 scripts/montar-demo.py <pasta-dos-quadros> src/assets/demo.webp
WebP animado em vez de GIF: cores de verdade (sem paleta de 256) e arquivo menor.
Também salva o último quadro em PNG, usado quando o sistema pede menos movimento."""
import json, sys
from PIL import Image, ImageChops

d, saida = sys.argv[1], sys.argv[2]
MIN_QUADRO = 40     # no máximo 25 quadros por segundo
frames = json.load(open(f'{d}/frames.json'))
# Recorte na folha (gravada pelo spec): só o texto do contrato e a legenda.
f = json.load(open(f'{d}/caixa.json'))
# Tamanho nativo (sem ampliar): o screencast sai em pixels CSS, e ampliar borra o texto.
caixa = tuple(round(v) for v in (f['x'] - 28, f['y'] + 24, f['x'] + f['width'] + 28, f['y'] + 24 + 456))
imgs, durs = [], []
for i, q in enumerate(frames):
    im = Image.open(f"{d}/{q['arq']}").convert('RGB').crop(caixa)
    dur = (frames[i + 1]['t'] - q['t']) * 1000 if i + 1 < len(frames) else 400
    # Junta quadros iguais (só o tempo conta) e os que vieram rápido demais (fica o mais novo).
    if imgs and (durs[-1] < MIN_QUADRO or not ImageChops.difference(im, imgs[-1]).getbbox()):
        if durs[-1] < MIN_QUADRO:
            imgs[-1] = im
        durs[-1] += dur
        continue
    imgs.append(im)
    durs.append(dur)
final = imgs[-1]
# Volta ao começo dissolvendo, para o loop não dar um salto.
for k in range(1, 9):
    imgs.append(Image.blend(final, imgs[0], k / 8))
    durs.append(45)
durs = [max(20, round(x)) for x in durs]
imgs[0].save(saida, save_all=True, append_images=imgs[1:], duration=durs, loop=0, quality=85, method=6)
final.save(saida.replace('.webp', '-final.png'), optimize=True)
print(len(imgs), 'quadros', round(sum(durs) / 1000, 1), 's')
