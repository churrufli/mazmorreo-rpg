"""Monta las cartas de la mano para armas, arrojadizos y varitas.

Pone el dibujo recortado del objeto (assets/img/<img>.webp) sobre un fondo pintado
de su color (ámbar los normales, el de su brillo los mágicos), con sombra y halo.
Sale assets/img/carta_<img>.webp a 256x384, como las de habilidades.

Uso: python3 scripts/montar-cartas-objetos.py [img ...]   (sin argumentos, todas)
"""
import os
import sys
import numpy as np
from PIL import Image, ImageChops, ImageEnhance, ImageFilter

IMG = 'assets/img/'
W, H = 256, 384
# Fondos de carta pintados (8 colores, originales fuera del repositorio).
FONDOS = os.environ.get('FONDOS', '/mnt/project-files/cartas-armas/fondos/')
# Imagen del objeto -> (fondo, color del halo si es mágico; None: halo cálido suave).
CARTAS = {
    'espada': ('ambar', None), 'espada_corta': ('ambar', None), 'cimitarra': ('ambar', None),
    'dagas': ('ambar', None), 'maza': ('ambar', None), 'martillo_guerra': ('ambar', None),
    'baston_mago': ('ambar', None), 'pico_minero': ('ambar', None), 'arco_corto': ('ambar', None),
    'ballesta_ligera': ('ambar', None), 'gran_hacha': ('ambar', None), 'mandoble': ('ambar', None),
    'alabarda': ('ambar', None), 'lanza': ('ambar', None), 'hacha_guerra': ('ambar', None),
    'espada_larga_mas1': ('azul', (110, 170, 255)), 'martillo_guerra_mas1': ('azul', (90, 170, 255)),
    'maza_mas1': ('dorado', (255, 235, 170)), 'estoque_mas1': ('dorado', (255, 210, 110)),
    'gran_hacha_mas1': ('rojo', (255, 60, 40)), 'hacha_guerra_mas1': ('naranja', (255, 130, 40)),
    'arco_largo_mas1': ('verde', (120, 220, 110)),
    'fuego_alquimista': ('naranja', None), 'vial_acido': ('verde', None), 'agua_bendita': ('dorado', None),
    'red': ('ambar', None), 'frasco_aceite': ('ambar', None),
    'varita_proyectiles': ('violeta', (190, 110, 255)), 'varita_telaranas': ('plata', (220, 220, 235)),
    # Pociones, ungüentos, polvo y pergaminos.
    'pocion_curacion': ('rojo', None), 'pocion_curacion_mayor': ('dorado', None), 'elixir_salud': ('turquesa', None),
    'pocion_crecimiento': ('rosa', None), 'unguento_restaurador': ('ambar', None), 'pepino_azul': ('ambar', None),
    'antidoto': ('turquesa', None), 'pocion_resistencia_veneno': ('verde', None), 'pocion_resistencia_acido': ('acido', None),
    'veneno_basico': ('sombra', None), 'pocion_resistencia_frio': ('azul', None), 'pocion_resistencia_fuego': ('naranja', None),
    'pocion_resistencia_necrotico': ('sombra', None), 'pocion_fuerza_gigante': ('ambar', None), 'pocion_heroismo': ('azul', None),
    'pocion_velocidad': ('dorado', None), 'polvo_desaparicion': ('violeta', None),
    'pergamino_escudo': ('azul', None), 'pergamino_conjuro': ('ambar', None),
    # Objetos del SRD de diciembre (2026-12-23).
    'estoque': ('ambar', None), 'lucero_alba': ('ambar', None), 'mangual': ('ambar', None), 'hacha_mano': ('ambar', None),
    'ballesta_pesada': ('ambar', None), 'lengua_fuego': ('rojo', (255, 120, 40)),
    'pocion_curacion_superior': ('rojo', None), 'pocion_invulnerabilidad': ('plata', None), 'pocion_trepar': ('ambar', None),
}


def fondo(color):
    c = Image.open(FONDOS + color + '.png').convert('RGB').resize((W, H), Image.LANCZOS)
    a = np.array(c, float)
    y = np.mgrid[0:H, 0:W][0].astype(float)
    a *= (1 - np.clip((y - H * 0.75) / (H * 0.25), 0, 1) * 0.5)[..., None]  # cuarto de abajo, para el nombre
    return Image.fromarray(a.clip(0, 255).astype('uint8')).convert('RGBA')


def carta(img, color, magia):
    bg = fondo(color)
    s = int(W * 0.94)
    obj = Image.open(IMG + img + '.webp').convert('RGBA').resize((s, s), Image.LANCZOS)
    pos = ((W - s) // 2, int(H * 0.40 - s / 2))
    alfa = Image.new('L', (W, H), 0)
    alfa.paste(obj.getchannel('A'), pos)
    # Charco oscuro detrás del arma para separarla del fondo.
    charco = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    charco.putalpha(alfa.filter(ImageFilter.MaxFilter(15)).filter(ImageFilter.GaussianBlur(14)).point(lambda v: int(v * 0.75)))
    bg.alpha_composite(charco)
    # Sombra proyectada, negra y algo desplazada.
    sombra = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    sombra.putalpha(alfa.point(lambda v: int(v * 0.9)).filter(ImageFilter.GaussianBlur(4)))
    bg.alpha_composite(sombra, (5, 8))
    if magia:  # halo del color de su magia
        halo = Image.new('RGBA', (W, H), magia + (0,))
        halo.putalpha(alfa.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(10)).point(lambda v: int(v * 0.8)))
        bg.alpha_composite(halo)
    # Filo fino de luz alrededor de la silueta.
    filo = Image.new('RGBA', (W, H), (magia or (255, 225, 170)) + (0,))
    borde = ImageChops.subtract(alfa.filter(ImageFilter.MaxFilter(3)), alfa).filter(ImageFilter.GaussianBlur(0.6))
    filo.putalpha(borde.point(lambda v: int(v * 0.85)))
    bg.alpha_composite(filo)
    obj = Image.merge('RGBA', (*ImageEnhance.Brightness(ImageEnhance.Contrast(obj.convert('RGB')).enhance(1.12)).enhance(1.12).split(), obj.getchannel('A')))
    bg.alpha_composite(obj, pos)
    bg.convert('RGB').save(IMG + 'carta_' + img + '.webp', quality=80)


for k in sys.argv[1:] or CARTAS:
    carta(k, *CARTAS[k])
    print('carta_' + k)
