"""Monta las cartas de la mano para armas, arrojadizos y varitas.

Pone el dibujo recortado del objeto (assets/img/<img>.webp) sobre un fondo pintado
(combate_mina), con sombra y un halo: cálido en los normales, del color de su magia
en los mágicos. Sale assets/img/carta_<img>.webp a 256x384, como las de habilidades.

Uso: python3 scripts/montar-cartas-objetos.py [img ...]   (sin argumentos, todas)
"""
import sys
import numpy as np
from PIL import Image, ImageEnhance, ImageFilter

IMG = 'assets/img/'
W, H = 256, 384
FONDO = 'combate_mina'
CALIDO = (255, 170, 80)
# Imagen del objeto -> color del halo si es mágico (None: luz cálida de antorcha).
CARTAS = {
    'espada': None, 'dagas': None, 'maza': None, 'baston_mago': None, 'pico_minero': None,
    'arco_corto': None, 'ballesta_ligera': None, 'gran_hacha': None, 'mandoble': None,
    'alabarda': None, 'lanza': None,
    'espada_larga_mas1': (110, 170, 255), 'maza_mas1': (255, 235, 170), 'estoque_mas1': (255, 210, 110),
    'martillo_guerra_mas1': (90, 170, 255), 'gran_hacha_mas1': (255, 60, 40),
    'hacha_guerra_mas1': (255, 130, 40), 'arco_largo_mas1': (120, 220, 110),
    'fuego_alquimista': None, 'vial_acido': None, 'agua_bendita': None, 'red': None, 'frasco_aceite': None,
    'varita_proyectiles': (190, 110, 255), 'varita_telaranas': (220, 220, 235),
}


def fondo(luz):
    im = Image.open(IMG + FONDO + '.webp').convert('RGB')
    w, _ = im.size
    m = int(w * 0.1)
    c = im.crop((m, 0, w - m, int((w - 2 * m) * 1.5))).resize((W, H), Image.LANCZOS)
    c = ImageEnhance.Brightness(c.filter(ImageFilter.GaussianBlur(1.2))).enhance(0.75)
    a = np.array(c, float)
    y, x = np.mgrid[0:H, 0:W].astype(float)
    g = np.clip(1 - np.sqrt(((x - W / 2) / W) ** 2 + ((y - H * 0.42) / H * 1.1) ** 2) / 0.5, 0, 1) ** 1.8
    a += np.array(luz, float)[None, None, :] * g[..., None] * 0.35
    a *= (1 - np.clip((y - H * 0.75) / (H * 0.25), 0, 1) * 0.5)[..., None]  # cuarto de abajo, para el nombre
    return Image.fromarray(a.clip(0, 255).astype('uint8')).convert('RGBA')


def carta(img, magia):
    bg = fondo(magia or CALIDO)
    s = int(W * 0.94)
    obj = Image.open(IMG + img + '.webp').convert('RGBA').resize((s, s), Image.LANCZOS)
    pos = ((W - s) // 2, int(H * 0.40 - s / 2))
    alfa = Image.new('L', (W, H), 0)
    alfa.paste(obj.getchannel('A'), pos)
    sombra = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    sombra.putalpha(alfa.point(lambda v: int(v * 0.7)).filter(ImageFilter.GaussianBlur(6)))
    bg.alpha_composite(sombra, (6, 9))
    halo = Image.new('RGBA', (W, H), (magia or (255, 200, 120)) + (0,))
    halo.putalpha(alfa.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(10)).point(lambda v: int(v * (0.8 if magia else 0.35))))
    bg.alpha_composite(halo)
    bg.alpha_composite(obj, pos)
    bg.convert('RGB').save(IMG + 'carta_' + img + '.webp', quality=80)


for k in sys.argv[1:] or CARTAS:
    carta(k, CARTAS[k])
    print('carta_' + k)
