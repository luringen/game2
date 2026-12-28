"""Pack the supplied GLB textures with Pillow. python tools/legend_maps.py <GLB directory>"""
from pathlib import Path
import struct
import json
import sys

NAMES = dict(zip(["samurai","kalestra","aelthira","drake"], ["shadowflame_samurai","kalestra_the_sorceress","aelthira__the_silver_oracle","dragon_character_3d_by_oscar_creativo"]))
# Source material index, atlas column count and tile width.
ATLAS = dict(samurai=([0,1,2,3,4,5],3,1024), kalestra=([2,3,4,5],2,1024),
             aelthira=([0],1,2048), drake=(list(range(15)),4,768))
OUT = Path(__file__).resolve().parents[1] / "img"


def source(hero):
    f = (Path(sys.argv[1]) / (NAMES[hero]+'.glb')).open('rb')
    f.seek(12)
    size, _ = struct.unpack('<II', f.read(8))
    doc = json.loads(f.read(size))
    return f, doc, f.tell()+8


def atlas(hero):
    import io
    from PIL import Image
    f, g, start = source(hero)
    order, columns, tile = ATLAS[hero]
    rows = (len(order)+columns-1)//columns
    for channel in ['color', 'normal', 'metal']:
        size = tile if channel=='color' else tile//2
        sheet = Image.new("RGBA" if channel=='color' else "RGB", (size*columns,size*rows))
        def get(tex, default):
            if tex is None:
                return Image.new("RGB",(size,size),default)
            img = g['images'][g['textures'][tex['index']]['source']]
            view = g['bufferViews'][img['bufferView']]
            f.seek(start+view.get('byteOffset',0))
            im = Image.open(io.BytesIO(f.read(view['byteLength'])))
            return im.resize((size,size),Image.Resampling.LANCZOS,reducing_gap=2.)
        for k,j in enumerate(order):
            m = g['materials'][j]
            pbr = m['pbrMetallicRoughness']
            if channel=='color':
                piece = get(pbr['baseColorTexture'], None)
            elif channel=='normal':
                piece = get(m.get('normalTexture'),(128,128,255))
            else:
                rm = get(pbr.get('metallicRoughnessTexture'),(0,177,30)).convert('RGB')
                glow = get(m.get('emissiveTexture'),(0,0,0)).convert('L')
                piece = Image.merge('RGB',(glow,rm.getchannel('G'),rm.getchannel('B')))
            sheet.paste(piece,(k%columns*size,k//columns*size))
        # Already filtered by the character pass. Keep the two data maps linear.
        dest = OUT / (hero+'-'+channel+'.webp')
        sheet.save(dest,quality=91 if channel=='color' else 86,method=4)
        print(dest.name, sheet.size, dest.stat().st_size, flush=True)
    f.close()


if __name__ == '__main__':
    for key in sys.argv[2:] or NAMES:
        atlas(key)
