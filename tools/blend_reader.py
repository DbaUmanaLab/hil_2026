"""Lettore minimo dei file .blend (Blender 2.8x-3.x, non compressi o zstd): mesh e materiali, senza Blender.

Legge l'intestazione, i blocchi del file e il catalogo SDNA; per ogni oggetto di tipo mesh restituisce
i vertici (già trasformati con la matrice dell'oggetto), i poligoni triangolati e il materiale di ogni faccia.
Formato delle mesh: MVert / MLoop / MPoly (fino a Blender 3.x).
Uso di prova: python tools/blend_reader.py models/<file>.blend
"""
import struct, io
import numpy as np


class Blend:
    def __init__(self, path):
        raw = open(path, 'rb').read()
        if raw[:4] == b'\x28\xb5\x2f\xfd':
            import zstandard
            raw = zstandard.ZstdDecompressor().stream_reader(io.BytesIO(raw)).read()
        assert raw[:7] == b'BLENDER', 'non è un file .blend'
        self.ptr = 8 if raw[7:8] == b'-' else 4
        self.end = '<' if raw[8:9] == b'v' else '>'
        self.version = int(raw[9:12])
        self.raw = raw
        self.blocks = []
        P = 'Q' if self.ptr == 8 else 'I'
        hfmt = self.end + '4si' + P + 'ii'
        hsz = struct.calcsize(hfmt)
        off = 12
        while off < len(raw):
            code, size, old, sdna, count = struct.unpack_from(hfmt, raw, off)
            code = code.rstrip(b'\0').decode('latin1')
            self.blocks.append((code, size, old, sdna, count, off + hsz))
            off += hsz + size
            if code == 'ENDB':
                break
        self.by_addr = {b[2]: b for b in self.blocks}
        self._sdna()

    def _sdna(self):
        b = next(b for b in self.blocks if b[0] == 'DNA1')
        d, o, e = self.raw, b[5], self.end

        def align(o):
            return (o + 3) & ~3

        def strings(o, n):
            out = []
            for _ in range(n):
                k = d.index(b'\0', o)
                out.append(d[o:k].decode('latin1'))
                o = k + 1
            return out, o
        assert d[o:o + 8] == b'SDNANAME'
        o += 8
        n = struct.unpack_from(e + 'i', d, o)[0]
        self.names, o = strings(o + 4, n)
        o = align(o)
        assert d[o:o + 4] == b'TYPE'
        n = struct.unpack_from(e + 'i', d, o + 4)[0]
        self.types, o = strings(o + 8, n)
        o = align(o)
        assert d[o:o + 4] == b'TLEN'
        self.tlen = list(struct.unpack_from(e + '%dh' % n, d, o + 4))
        o = align(o + 4 + 2 * n)
        assert d[o:o + 4] == b'STRC'
        n = struct.unpack_from(e + 'i', d, o + 4)[0]
        o += 8
        self.struct_fields = {}
        for _ in range(n):
            t, nf = struct.unpack_from(e + 'hh', d, o)
            o += 4
            fields, off = {}, 0
            for _ in range(nf):
                ft, fn = struct.unpack_from(e + 'hh', d, o)
                o += 4
                name = self.names[fn]
                size = self._field_size(ft, name)
                key = name.split('[')[0].lstrip('*').lstrip('(').lstrip('*')
                fields[key] = (self.types[ft], name, off, size)
                off += size
            self.struct_fields[self.types[t]] = fields

    def _field_size(self, ft, name):
        base = self.ptr if name.startswith('*') or name.startswith('(*') else self.tlen[ft]
        mult = 1
        for part in name.split('[')[1:]:
            mult *= int(part.split(']')[0])
        return base * mult

    def get(self, stype, base, field):
        t, name, off, size = self.struct_fields[stype][field]
        if name.startswith('*'):
            return struct.unpack_from(self.end + ('Q' if self.ptr == 8 else 'I'), self.raw, base + off)[0]
        fmt = {'int': 'i', 'float': 'f', 'short': 'h', 'char': 'b', 'uchar': 'B', 'double': 'd'}[t]
        n = size // struct.calcsize(fmt)
        v = struct.unpack_from(self.end + '%d%s' % (n, fmt), self.raw, base + off)
        return v if n > 1 else v[0]

    def id_name(self, base):
        t, name, off, size = self.struct_fields['ID']['name']
        return self.raw[base + off: base + off + size].split(b'\0')[0].decode('utf-8', 'replace')[2:]

    def array(self, addr, stype):
        b = self.by_addr.get(addr)
        if not b:
            return []
        sz = self.tlen[self.types.index(stype)]
        return [b[5] + i * sz for i in range(b[4])]

    def pointers(self, addr, count):
        b = self.by_addr.get(addr)
        if not b:
            return []
        return list(struct.unpack_from(self.end + '%d%s' % (count, 'Q' if self.ptr == 8 else 'I'), self.raw, b[5]))


def mesh_objects(path):
    """[{name, material_names, V (Nx3, coordinate del mondo), F (Mx3), mat (M)}] per ogni oggetto mesh."""
    B = Blend(path)
    mats = {old: B.id_name(off) for code, size, old, sdna, count, off in B.blocks if code == 'MA'}
    out = []
    for code, size, old, sdna, count, off in B.blocks:
        if code != 'OB' or B.get('Object', off, 'type') != 1:          # OB_MESH
            continue
        M = np.array(B.get('Object', off, 'obmat'), dtype=np.float64).reshape(4, 4).T
        mb = B.by_addr.get(B.get('Object', off, 'data'))
        if not mb:
            continue
        mo = mb[5]
        V = np.array([B.get('MVert', a, 'co') for a in B.array(B.get('Mesh', mo, 'mvert'), 'MVert')], dtype=np.float64)
        L = np.array([B.get('MLoop', a, 'v') for a in B.array(B.get('Mesh', mo, 'mloop'), 'MLoop')], dtype=np.int64)
        mnames = [mats.get(p, '') for p in B.pointers(B.get('Mesh', mo, 'mat'), B.get('Mesh', mo, 'totcol'))]
        F, FM = [], []
        for a in B.array(B.get('Mesh', mo, 'mpoly'), 'MPoly'):
            ls, tl, mi = B.get('MPoly', a, 'loopstart'), B.get('MPoly', a, 'totloop'), B.get('MPoly', a, 'mat_nr')
            vs = L[ls:ls + tl]
            for k in range(1, tl - 1):
                F.append((vs[0], vs[k], vs[k + 1]))
                FM.append(mi)
        Vw = (M @ np.c_[V, np.ones(len(V))].T).T[:, :3]
        F = np.array(F, dtype=np.int64).reshape(-1, 3)
        if np.linalg.det(M[:3, :3]) < 0:
            F = F[:, ::-1]
        out.append({'name': B.id_name(off), 'material_names': mnames, 'V': Vw, 'F': F, 'mat': np.array(FM, dtype=np.int64)})
    return out


if __name__ == '__main__':
    import sys
    for o in mesh_objects(sys.argv[1]):
        V = o['V']
        print(o['name'], 'vertici', len(V), 'triangoli', len(o['F']), 'materiali', o['material_names'],
              'min', np.round(V.min(0), 3), 'max', np.round(V.max(0), 3))
        for mi in np.unique(o['mat']):
            sel = o['F'][o['mat'] == mi]
            P = V[np.unique(sel)]
            nm = o['material_names'][mi] if mi < len(o['material_names']) else '?'
            print('   mat', mi, nm, 'triangoli', len(sel), 'min', np.round(P.min(0), 3), 'max', np.round(P.max(0), 3))
