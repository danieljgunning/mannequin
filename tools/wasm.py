"""A small compiler, from a plain corner of Python to WebAssembly, for the sums that have to be fast (tools/cloth.py).

    python tools/wasm.py            writes js/cloth/cloth.wasm from tools/cloth.py

It is here so that nothing has to be installed. The source is read as Python but never run as such:
- every number is an i32 (whole, also used for places in memory), an f32, or a v4: four f32 that are worked on at once. A variable is of the kind
  it is first given. `1` is whole and `1.0` isn't, but a whole number written beside an f32 or a v4 is taken as one of those.
- I[p], F[p], V[p] and B[p] are the i32, f32, v4 and byte at byte p of memory.
- there are if, while, for … in range(), break, continue, return, `a if c else b`, and and or.
- the built-in functions are in CALLS and in Maker.call().
"""
import ast, struct, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
KIND = {"i32": 0x7F, "f32": 0x7D, "v4": 0x7B}


def u(n):
    out = b""
    while True:
        b = n & 127; n >>= 7
        if not n:
            return out + bytes([b])
        out += bytes([b | 128])


def s(n):
    out = b""
    while True:
        b = n & 127; n >>= 7
        if (n == 0 and not b & 64) or (n == -1 and b & 64):
            return out + bytes([b])
        out += bytes([b | 128])


simd = lambda n: b"\xfd" + u(n)
vec = lambda items: u(len(items)) + b"".join(items)
section = lambda i, body: bytes([i]) + u(len(body)) + body

OPS = {
    "i32": {"Add": b"\x6a", "Sub": b"\x6b", "Mult": b"\x6c", "FloorDiv": b"\x6d", "Mod": b"\x6f", "BitAnd": b"\x71", "BitOr": b"\x72", "BitXor": b"\x73", "LShift": b"\x74", "RShift": b"\x75",
            "Eq": b"\x46", "NotEq": b"\x47", "Lt": b"\x48", "Gt": b"\x4a", "LtE": b"\x4c", "GtE": b"\x4e"},
    "f32": {"Add": b"\x92", "Sub": b"\x93", "Mult": b"\x94", "Div": b"\x95", "Eq": b"\x5b", "NotEq": b"\x5c", "Lt": b"\x5d", "Gt": b"\x5e", "LtE": b"\x5f", "GtE": b"\x60"},
    "v4": {"Add": simd(0xE4), "Sub": simd(0xE5), "Mult": simd(0xE6), "Div": simd(0xE7)},
}
# name: (what it takes, what it gives, code)
CALLS = {
    "sqrt": (["f32"], "f32", b"\x91"), "abs": (["f32"], "f32", b"\x8b"), "floor": (["f32"], "f32", b"\x8e"), "min": (["f32", "f32"], "f32", b"\x96"), "max": (["f32", "f32"], "f32", b"\x97"),
    "whole": (["f32"], "i32", b"\xfc\x00"), "real": (["i32"], "f32", b"\xb2"), "bits": (["i32"], "f32", b"\xbe"),
    "splat": (["f32"], "v4", simd(0x13)), "x_": (["v4"], "f32", simd(0x1F) + b"\0"), "y_": (["v4"], "f32", simd(0x1F) + b"\1"), "z_": (["v4"], "f32", simd(0x1F) + b"\2"), "w_": (["v4"], "f32", simd(0x1F) + b"\3"),
    "vmin": (["v4", "v4"], "v4", simd(0xE8)), "vmax": (["v4", "v4"], "v4", simd(0xE9)), "vfloor": (["v4"], "v4", simd(0x68)),
    "vint": (["v4"], "v4", simd(0xF8)), "imul4": (["v4", "v4"], "v4", simd(0xB5)), "ix": (["v4"], "i32", simd(0x1B) + b"\0"), "iy": (["v4"], "i32", simd(0x1B) + b"\1"), "iz": (["v4"], "i32", simd(0x1B) + b"\2"),
}
swizzle = lambda order: simd(0x0D) + bytes(k * 4 + b for k in order for b in range(4))


class Maker:
    """One function."""
    def __init__(self, node, names, consts):
        self.node, self.names, self.consts = node, names, consts; self.kinds, self.index, self.depth, self.loops = {}, {}, 0, []
        self.takes = [a.annotation.id for a in node.args.args]; self.gives = node.returns.id if node.returns else None
        for a in node.args.args:
            self.local(a.arg, a.annotation.id)
        body = b"".join(map(self.do, node.body)); own = [k for k in list(self.kinds.values())[len(self.takes):]]
        if self.gives:
            body += b"\x00" # it never gets as far as this
        code = vec([u(1) + bytes([KIND[k]]) for k in own]) + body + b"\x0b"; self.code = u(len(code)) + code

    def wrong(self, node, why):
        sys.exit(f"tools/cloth.py:{node.lineno}: {why}")

    def local(self, name, kind):
        if name not in self.index:
            self.index[name] = len(self.index); self.kinds[name] = kind
        return self.index[name]

    # --- What is done -------------------------------------------------------------
    def do(self, n):
        t = type(n).__name__
        if t == "Expr":
            if isinstance(n.value, ast.Constant): # words about it
                return b""
            code, kind = self.of(n.value); return code + (b"\x1a" if kind else b"")
        if t == "Assign":
            to = n.targets[0]
            if isinstance(to, ast.Tuple):
                self.wrong(n, "one at a time")
            if isinstance(to, ast.Subscript):
                at, off = self.place(to.slice); want = {"I": "i32", "B": "i32", "F": "f32", "V": "v4"}[to.value.id]
                return at + self.want(n.value, want) + {"I": b"\x36\x02", "B": b"\x3a\x00", "F": b"\x38\x02", "V": simd(0x0B) + b"\x04"}[to.value.id] + u(off)
            if to.id in self.kinds:
                code = self.want(n.value, self.kinds[to.id])
            else:
                code, kind = self.of(n.value)
                if not kind:
                    self.wrong(n, "that gives nothing")
                self.local(to.id, kind)
            return code + b"\x21" + u(self.index[to.id])
        if t == "AugAssign":
            as_load = ast.copy_location(ast.Name(n.target.id), n) if isinstance(n.target, ast.Name) else n.target
            return self.do(ast.copy_location(ast.Assign([n.target], ast.copy_location(ast.BinOp(as_load, n.op, n.value), n)), n))
        if t == "If":
            code = self.test(n.test) + b"\x04\x40"; self.depth += 1; code += b"".join(map(self.do, n.body))
            if n.orelse:
                code += b"\x05" + b"".join(map(self.do, n.orelse))
            self.depth -= 1; return code + b"\x0b"
        if t == "While":
            return self.loop(self.test(n.test) if not (isinstance(n.test, ast.Constant) and n.test.value) else None, n.body, b"")
        if t == "For":
            a = n.iter.args; lo, hi, by = (ast.Constant(0), a[0], ast.Constant(1)) if len(a) == 1 else (a[0], a[1], a[2] if len(a) > 2 else ast.Constant(1))
            for q in (lo, hi, by):
                ast.copy_location(q, n) if not hasattr(q, "lineno") else None
            i = n.target; start = self.do(ast.copy_location(ast.Assign([i], lo), n)); down = isinstance(by, ast.UnaryOp)
            return start + self.loop(self.want(i, "i32") + self.want(hi, "i32") + (b"\x4a" if down else b"\x48"), n.body, self.do(ast.copy_location(ast.AugAssign(i, ast.Add(), by), n)))
        if t in ("Break", "Continue"):
            return b"\x0c" + u(self.depth - self.loops[-1][t == "Continue"])
        if t == "Return":
            return (self.want(n.value, self.gives) if n.value else b"") + b"\x0f"
        if t == "Pass":
            return b""
        self.wrong(n, f"no {t} here")

    def loop(self, test, body, after):
        # block { loop { leave unless test; block { body } after; again } }
        code = b"\x02\x40\x03\x40" + (test + b"\x45\x0d\x01" if test else b"") + b"\x02\x40"; self.loops.append((self.depth + 1, self.depth + 3)); self.depth += 3
        code += b"".join(map(self.do, body)); self.depth -= 3; self.loops.pop(); return code + b"\x0b" + after + b"\x0c\x00\x0b\x0b"

    # --- What things come to ------------------------------------------------------
    def place(self, n):
        """A place in memory, with a number added at the end left for the instruction itself."""
        if isinstance(n, ast.BinOp) and isinstance(n.op, ast.Add) and isinstance(n.right, ast.Constant):
            return self.want(n.left, "i32"), n.right.value
        return self.want(n, "i32"), 0

    def test(self, n):
        code, kind = self.of(n); return code if kind == "i32" else self.wrong(n, "that isn't a yes or no")

    def number(self, v, kind):
        return b"\x41" + s(int(v)) if kind == "i32" else b"\x43" + struct.pack("<f", v) if kind == "f32" else simd(0x0C) + struct.pack("<4f", v, v, v, v)

    def fixed(self, n):
        """The number something always is, if it is one."""
        if isinstance(n, ast.Constant) and isinstance(n.value, (int, float)):
            return n.value
        if isinstance(n, ast.Name) and n.id in self.consts and n.id not in self.kinds:
            return self.consts[n.id]
        if isinstance(n, ast.UnaryOp) and isinstance(n.op, ast.USub) and self.fixed(n.operand) is not None:
            return -self.fixed(n.operand)

    def want(self, n, kind):
        v = self.fixed(n)
        if v is not None:
            return self.wrong(n, "a whole number is needed") if kind == "i32" and isinstance(v, float) else self.number(v, kind)
        code, k = self.of(n)
        if k == "f32" and kind == "v4":
            return code + simd(0x13)
        return code if k == kind else self.wrong(n, f"this is {k}, and {kind} is needed")

    def kind(self, n):
        v = self.fixed(n); return ("i32" if isinstance(v, int) else "f32") if v is not None else self.of(n)[1]

    def of(self, n):
        t = type(n).__name__; v = self.fixed(n)
        if v is not None:
            k = "i32" if isinstance(v, int) else "f32"; return self.number(v, k), k
        if t == "Name":
            return (b"\x20" + u(self.index[n.id]), self.kinds[n.id]) if n.id in self.kinds else self.wrong(n, f"what is {n.id}?")
        if t == "BinOp" or t == "Compare":
            a, b, op = (n.left, n.right, n.op) if t == "BinOp" else (n.left, n.comparators[0], n.ops[0]); fa, fb = self.fixed(a) is not None, self.fixed(b) is not None
            ka, kb = self.kind(a), self.kind(b); order = ["i32", "f32", "v4"]; k = kb if fa and not fb else ka if fb and not fa else max(ka, kb, key=order.index)
            if fa and not fb and ka == "f32" and kb == "i32" or fb and not fa and kb == "f32" and ka == "i32":
                self.wrong(n, "whole and real numbers together")
            code = OPS[k].get(type(op).__name__) or self.wrong(n, f"no {type(op).__name__} for {k}"); return self.want(a, k) + self.want(b, k) + code, "i32" if t == "Compare" else k
        if t == "UnaryOp":
            if isinstance(n.op, ast.Not):
                return self.test(n.operand) + b"\x45", "i32"
            code, k = self.of(n.operand); return (code + b"\x8c", k) if k == "f32" else (code + simd(0xE1), k) if k == "v4" else (b"\x41\x00" + code + b"\x6b", k)
        if t == "BoolOp":
            code = self.test(n.values[0])
            for q in n.values[1:]:
                self.depth += 1; code += b"\x04\x7f" + (self.test(q) + b"\x05\x41\x00" if isinstance(n.op, ast.And) else b"\x41\x01\x05" + self.test(q)) + b"\x0b"; self.depth -= 1
            return code, "i32"
        if t == "IfExp":
            fa = self.fixed(n.body) is not None; k = self.kind(n.orelse if fa else n.body); return self.want(n.body, k) + self.want(n.orelse, k) + self.test(n.test) + b"\x1b", k # both are worked out
        if t == "Subscript":
            at, off = self.place(n.slice); return {"I": (at + b"\x28\x02" + u(off), "i32"), "B": (at + b"\x2d\x00" + u(off), "i32"), "F": (at + b"\x2a\x02" + u(off), "f32"), "V": (at + simd(0x00) + b"\x04" + u(off), "v4")}[n.value.id]
        if t == "Call":
            return self.call(n)
        self.wrong(n, f"no {t} here")

    def kept(self, n, name):
        """Work out a v4 and put it aside under a name of its own, to be used more than once."""
        name = f"{name}@{n.lineno}.{n.col_offset}"; code = self.want(n, "v4"); i = self.local(name, "v4"); return code + b"\x21" + u(i), b"\x20" + u(i)

    def call(self, n):
        name, a = n.func.id, n.args
        if name == "dot": # of the first three
            mul = ast.copy_location(ast.BinOp(a[0], ast.Mult(), a[1]), n); put, get = self.kept(mul, "dot"); lane = lambda k: get + simd(0x1F) + bytes([k])
            return put + lane(0) + lane(1) + b"\x92" + lane(2) + b"\x92", "f32"
        if name == "cross":
            (p, P), (q, Q) = self.kept(a[0], "a"), self.kept(a[1], "b"); yzx, zxy = swizzle([1, 2, 0, 3]), swizzle([2, 0, 1, 3]); turn = lambda g, order: g + g + order
            return p + q + turn(P, yzx) + turn(Q, zxy) + simd(0xE6) + turn(P, zxy) + turn(Q, yzx) + simd(0xE6) + simd(0xE5), "v4"
        if name == "vec": # three numbers, and nothing in the last
            return simd(0x0C) + bytes(16) + b"".join(self.want(q, "f32") + simd(0x20) + bytes([k]) for k, q in enumerate(a)), "v4"
        if name == "mask": # numbers for whole ones, all four alike or each its own
            return simd(0x0C) + struct.pack("<4i", *[self.fixed(q) for q in a]), "v4"
        takes, gives, code = CALLS.get(name) or ((self.names[name][1], self.names[name][2], b"\x10" + u(self.names[name][0])) if name in self.names else self.wrong(n, f"no function {name}"))
        if len(takes) != len(a):
            self.wrong(n, f"{name} takes {len(takes)}")
        return b"".join(self.want(q, k) for q, k in zip(a, takes)) + code, gives


def build(text):
    tree = ast.parse(text); consts, defs = {}, []
    for n in tree.body:
        if isinstance(n, ast.Assign):
            consts[n.targets[0].id] = eval(compile(ast.Expression(n.value), "", "eval"), {}, dict(consts))
        elif isinstance(n, ast.FunctionDef):
            defs.append(n)
    names = {d.name: (i, [a.annotation.id for a in d.args.args], d.returns.id if d.returns else None) for i, d in enumerate(defs)}; made = [Maker(d, names, consts) for d in defs]
    types = vec([b"\x60" + vec([bytes([KIND[k]]) for k in m.takes]) + vec([bytes([KIND[m.gives]])] if m.gives else []) for m in made]); text_ = lambda q: u(len(q)) + q.encode()
    shown = [d.name for d, m in zip(defs, made) if "v4" not in m.takes and m.gives != "v4"]
    return (b"\0asm\1\0\0\0" + section(1, types) + section(2, vec([text_("env") + text_("memory") + b"\x02\x00\x01"])) + section(3, vec([u(i) for i in range(len(made))]))
            + section(7, vec([text_(q) + b"\0" + u(names[q][0]) for q in shown])) + section(10, vec([m.code for m in made])))


if __name__ == "__main__":
    out = build((ROOT / "tools/cloth.py").read_text("utf-8")); (ROOT / "js/cloth/cloth.wasm").write_bytes(out); print(f"js/cloth/cloth.wasm: {len(out)} bytes")
