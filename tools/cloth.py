# The sums of the cloth that have to be fast. tools/wasm.py turns this into js/cloth/cloth.wasm, so run that after any change here.
# Read as Python, but in a small corner of it: see the notes at the top of wasm.py. What calls these, and why, is in js/cloth/solver.js.
#
# Points are four f32 each (x, y, z and nothing), so that one is worked on at a time as a v4. To save sums, lists of points hold how many bytes
# in each one is (16 for each) and not its number. Lists of things with several parts have them side by side, as given above each function.

A = 73856093
B_ = 19349663
C = 83492791


# --- Finding what is near ---------------------------------------------------------------
# A hash is: cell size, mask, start, items, points, how many, keys. Points are put in boxes, so nearby ones can be found quickly.

def box(h: i32):
    n = I[h + 20]; p = I[h + 16]; start = I[h + 8]; items = I[h + 12]; keys = I[h + 24]; mask = I[h + 4]; c = splat(1 / F[h])
    for q in range(start, start + mask * 4 + 8, 4):
        I[q] = 0
    for i in range(n):
        k = imul4(vint(vfloor(V[p + i * 16] * c)), mask4())
        key = ((ix(k) ^ iy(k)) ^ iz(k)) & mask
        I[keys + i * 4] = key
        I[start + key * 4 + 4] = I[start + key * 4 + 4] + 1
    for q in range(start, start + mask * 4 + 4, 4):
        I[q + 4] = I[q + 4] + I[q]
    for i in range(n - 1, -1, -1): # last to first, so each box keeps its points in order
        q = start + I[keys + i * 4] * 4 + 4
        I[q] = I[q] - 1
        I[items + I[q] * 4] = i
    for q in range(start, start + mask * 4 + 4, 4): # that left them all one place on
        I[q] = I[q + 4]
    I[start + mask * 4 + 4] = n


def mask4() -> v4:
    return mask(A, B_, C, 0)


def nearest(h: i32, at: v4) -> i32:
    c = F[h]; m = I[h + 4]; start = I[h + 8]; items = I[h + 12]; p = I[h + 16]
    g = vfloor(at / c); f = at / c - g; k = imul4(vint(g), mask4()); kx = ix(k); ky = iy(k); kz = iz(k); fx = x_(f); fy = y_(f); fz = z_(f)
    best = -1; bd = c * c; c2 = bd
    for i in range(-1, 2):
        ex = fx if i < 0 else (1 - fx if i > 0 else 0.0)
        for j in range(-1, 2):
            ey = fy if j < 0 else (1 - fy if j > 0 else 0.0)
            for l in range(-1, 2):
                ez = fz if l < 0 else (1 - fz if l > 0 else 0.0)
                if (ex * ex + ey * ey + ez * ez) * c2 >= bd: # nothing in that box can be nearer
                    continue
                key = (((kx + i * A) ^ (ky + j * B_)) ^ (kz + l * C)) & m
                e = I[start + key * 4 + 4]
                for q in range(I[start + key * 4], e):
                    v = I[items + q * 4]; d = V[p + v * 16] - at; dd = dot(d, d)
                    if dd < bd:
                        bd = dd; best = v
    return best


def seek(n: i32, x: i32, near: i32, hangs: i32, f: i32, body: i32, trunk: i32, often: i32):
    """Which skin each point is near. It is followed from there as the cloth moves, so only a few are looked for afresh each time."""
    for i in range(n):
        every = 4 if I[near + i * 4] < 0 else often
        if ((i + f) & (every - 1)) == 0 or f < 2:
            I[near + i * 4] = nearest(trunk if B[hangs + i] else body, V[x + i * 16])


def seek_some(n: i32, x: i32, out: i32, f: i32, every: i32, h: i32, all: i32):
    for i in range(n):
        if all or ((i + f) & (every - 1)) == 0:
            I[out + i * 4] = nearest(h, V[x + i * 16])


def seek_under(n: i32, x: i32, under: i32, of: i32, f: i32, every: i32, h: i32, g: i32, all: i32):
    """What is worn beneath, one piece at a time: `of` says which piece was found."""
    for i in range(n):
        if all or ((i + f) & (every - 1)) == 0:
            if g == 0:
                I[under + i * 4] = -1
            v = nearest(h, V[x + i * 16])
            if v >= 0:
                I[under + i * 4] = v; B[of + i] = g


def seek_over(n: i32, x: i32, over: i32, may: i32, f: i32, every: i32, h: i32, all: i32):
    for i in range(n):
        if all or ((i + f) & (every - 1)) == 0:
            I[over + i * 4] = nearest(h, V[x + i * 16]) if B[may + i] else -1


def close(n: i32, h: i32, x: i32, shape: i32, pairs: i32, most: i32) -> i32:
    """Pairs of points on different folds that have come close. Gives how many."""
    m = I[h + 4]; start = I[h + 8]; items = I[h + 12]; c = F[h]; out = 0
    for i in range(n):
        at = V[x + i * 16]; r = V[shape + i * 16]; k = imul4(vint(vfloor(at / c)), mask4()); kx = ix(k); ky = iy(k); kz = iz(k)
        for a in range(2):
            for b in range(-1, 2):
                for d in range(-1, 2):
                    key = (((kx + a * A) ^ (ky + b * B_)) ^ (kz + d * C)) & m; e = I[start + key * 4 + 4]
                    for q in range(I[start + key * 4], e):
                        j = I[items + q * 4]
                        if j <= i and a == 0:
                            if j == i or b < 0 or (b == 0 and d <= 0):
                                continue
                        s = at - V[x + j * 16]
                        if dot(s, s) > 0.000144:
                            continue
                        s = r - V[shape + j * 16]
                        if dot(s, s) > 0.0009 and out < most:
                            I[pairs + out * 8] = i * 16; I[pairs + out * 8 + 4] = j * 16; out += 1
    return out


# --- One small step ---------------------------------------------------------------------

def move(n: i32, x: i32, v: i32, prev: i32, nor: i32, dt: f32, damp: f32, drag: f32, fall: f32, w: f32, aw: f32, wx: f32, wy: f32, wz: f32):
    """Weight, air and spinning. Air pushes on cloth face on, hardly at all edge on. `w` is how fast she is turning and `aw` how fast that changes."""
    wind = vec(wx, wy, wz); down = vec(0.0, -fall * dt, 0.0); turning = w != 0 or aw != 0
    for o in range(0, n * 16, 16):
        X = V[x + o]; u = V[v + o]; N = V[nor + o]; air = wind - u
        if turning:
            air += vec(-w * z_(X), 0.0, w * x_(X))
        push = max(-60, min(60, dot(air, N) * drag)); go = N * (push * dt) + down
        if turning:
            px = x_(X); pz = z_(X); gx = dt * (w * w * px - 2 * w * z_(u) - aw * pz)
            go += vec(gx, 0.0, dt * (w * w * pz + 2 * w * (x_(u) + gx + x_(N) * push * dt) * damp + aw * px))
        V[prev + o] = X
        V[x + o] = X + (u + go) * (damp * dt)


def edges(e: i32, m: i32, x: i32, firm: f32, give: f32):
    """Links: two points, their length, and 0 along the threads or 1 across them, which is how readily they are pulled back to it: `firm`, or `firm` and `give`. Always from top to bottom: taking turns makes the cloth tremble."""
    for q in range(e, e + m * 16, 16):
        a = x + I[q]; b = x + I[q + 4]; P = V[a]; Q = V[b]; D = P - Q; l = max(sqrt(dot(D, D)), 1e-9); D = D * ((1 - F[q + 8] / l) * (firm + give * F[q + 12]))
        V[a] = P - D
        V[b] = Q + D


def bends(e: i32, m: i32, x: i32, prev: i32, keep: f32, soft: f32):
    """Folds: four points, their shares, how soft it is, and how sharp it is in the pattern. The sum always points out of the fold, so its length is how sharp the fold is.
    Done only every few steps it moves things further at a time, and `keep` is how much of that mustn't count as speed."""
    for q in range(e, e + m * 48, 48):
        a = x + I[q]; b = x + I[q + 4]; c = x + I[q + 8]; d = x + I[q + 12]; P = V[a]; Q = V[b]; R = V[c]; S = V[d]
        # Gone by differences, as these are tiny beside where the points are.
        kb = F[q + 20]; kc = F[q + 24]; kd = F[q + 28]; D = (Q - P) * kb + (R - P) * kc + (S - P) * kd; l = sqrt(dot(D, D))
        if l < 1e-7:
            continue
        D = D * ((l - F[q + 36]) / (l * (1 + soft * F[q + 32])))
        V[a] = P - D * F[q + 16]
        V[b] = Q - D * kb
        V[c] = R - D * kc
        V[d] = S - D * kd
        if keep > 0:
            D = D * keep; a += prev - x; b += prev - x; c += prev - x; d += prev - x
            V[a] = V[a] - D * F[q + 16]
            V[b] = V[b] - D * kb
            V[c] = V[c] - D * kc
            V[d] = V[d] - D * kd


def tethers(n: i32, x: i32, t: i32):
    """No point may hang further from where the cloth is held than there is cloth between them: where that is, and how much."""
    for i in range(n):
        a = I[t + i * 8]
        if a < 0:
            continue
        o = x + i * 16; P = V[o]; Q = V[x + a]; D = P - Q; r = F[t + i * 8 + 4]; dd = dot(D, D)
        if dd > r * r:
            V[o] = P - D * (1 - r / sqrt(dd))


def pins(p: i32, m: i32, x: i32, to: i32):
    for q in range(p, p + m * 8, 8):
        o = I[q]; P = V[x + o]
        V[x + o] = P + (V[to + o] - P) * F[q + 4]


def home(n: i32, x: i32, to: i32, k: f32):
    for o in range(0, n * 16, 16):
        P = V[x + o]
        V[x + o] = P + (V[to + o] - P) * k


def apart(pairs: i32, m: i32, x: i32):
    for q in range(pairs, pairs + m * 8, 8):
        a = x + I[q]; b = x + I[q + 4]; P = V[a]; Q = V[b]; D = P - Q; dd = dot(D, D)
        if dd > 0.000081 or dd < 1e-12:
            continue
        l = sqrt(dd); D = D * ((0.009 - l) / l * 0.25)
        V[a] = P + D
        V[b] = Q - D


def over_it(n: i32, x: i32, nor: i32, under: i32, of: i32, g: i32, gx: i32, gn: i32, rim: i32, fast: i32, give: f32):
    """Keep cloth off a piece worn beneath it. That one gives way a little too, unless it is at rest."""
    for i in range(n):
        h = I[under + i * 4]
        if h < 0 or B[of + i] != g:
            continue
        o = i * 16; r = h * 16; P = V[x + o]; Q = V[gx + r]; N = V[nor + o] if fast else V[gn + r]; D = P - Q; d = dot(D, N)
        if d > 0.0068 or d < -0.03:
            continue
        if B[rim + h] and dot(D, D) - d * d > 0.0001: # past its hem
            continue
        c = 0.0068 - d
        V[x + o] = P + N * (c * 0.7)
        if give > 0:
            V[gx + r] = Q - N * (c * give)


def under_it(n: i32, x: i32, over: i32, gx: i32, gn: i32, rim: i32, fast: i32, far: f32, k: f32):
    """And the other way about: keep cloth under the piece that is worn over it."""
    for i in range(n):
        h = I[over + i * 4]
        if h < 0:
            continue
        edge = B[rim + h]
        if edge and fast == 0:
            continue
        o = i * 16; P = V[x + o]; N = V[gn + h * 16]; D = P - V[gx + h * 16]; d = dot(D, N)
        if d < -0.004 or d > far:
            continue
        if edge and dot(D, D) - d * d > 0.0002:
            continue
        V[x + o] = P - N * ((d + 0.004) * k)


def arm(n: i32, x: i32, hangs: i32, ax: f32, ay: f32, az: f32, dx: f32, dy: f32, dz: f32, len2: f32, nx: f32, ny: f32, deep: f32, wide: f32, y0: f32, y1: f32):
    """Hands and forearms stay outside skirts and hems, so nothing can hook over them."""
    for i in range(n):
        if B[hangs + i] == 0:
            continue
        o = x + i * 16; y = F[o + 4]
        if y < y0 or y > y1:
            continue
        side = -1.0 if F[o] < 0 else 1.0; px = F[o] * side - ax; py = y - ay; t = (px * dx + py * dy) / len2
        if t < 0 or t > 1:
            continue
        z = (F[o + 8] - az - dz * t) / wide
        if z > 1 or z < -1:
            continue
        c = deep * sqrt(1 - z * z) - ((px - dx * t) * nx + (py - dy * t) * ny)
        if c <= 0:
            continue
        k = min(c, 0.004)
        F[o] = F[o] + nx * k * side
        F[o + 4] = y + ny * k


def part(at: f32, a: f32, b: f32) -> f32:
    return min(1, max(0, (at - a) / (b - a)))


def web(n: i32, x: i32, W: i32, top: f32, thick: f32):
    """A skirt rests on a straight line from thigh to thigh, not in between them."""
    for o in range(x, x + n * 16, 16):
        h = F[o + 4] / 0.02
        if h > top + 2 or h < 0:
            continue
        l = min(h, top); a = whole(floor(l)); f = l - real(a); a = W + a * 32; r = V[a] + (V[a + 32] - V[a]) * f; b = V[a + 16] + (V[a + 48] - V[a + 16]) * f
        X = F[o]; Z = F[o + 8]; ax = x_(r); bx = z_(r); cx = x_(b); dx = z_(b)
        if X < min(ax, cx) or X > max(bx, dx):
            continue
        front = y_(r) + (w_(r) - y_(r)) * part(X, ax, bx) + thick; back = y_(b) + (w_(b) - y_(b)) * part(X, cx, dx) - thick; fade = 1 - max(0, h - top) / 2
        if Z * 2 > front + back:
            if Z < front and X > ax and X < bx:
                F[o + 8] = Z + min(0.004, (front - Z) * 0.5) * fade
        elif Z > back and X > cx and X < dx:
            F[o + 8] = Z - min(0.004, (Z - back) * 0.5) * fade


def climb(v: i32, at: v4, p: i32, start: i32, list: i32) -> i32:
    """Walk downhill along the skin from the last known closest point."""
    D = V[p + v * 16] - at; d = dot(D, D)
    for hop in range(4):
        to = -1; e = I[start + v * 4 + 4]
        for i in range(I[start + v * 4], e):
            q = I[list + i * 4]; D = V[p + q * 16] - at; dd = dot(D, D)
            if dd < d:
                d = dd; to = q
        if to < 0:
            break
        v = to
    return v


def touch(n: i32, x: i32, prev: i32, v: i32, target: i32, near: i32, hangs: i32, bp: i32, bn: i32, bare: i32, start: i32, list: i32, walk: i32, open: i32, thick: f32, grip: f32, ground: f32, dt: f32, gated: i32, gp: i32, gn: i32, rare: i32) -> f32:
    """Keep cloth out of the skin, behind the tongue of a shoe and off the floor, and see how fast it ended up going. Gives how much it stirs."""
    floor_ = vec(-99.0, ground, -99.0); most = 5 * dt; most2 = most * most; per = 1 / dt; all = 0.0
    for i in range(n):
        o = i * 16; P = V[x + o]; was = V[prev + o]; h = I[near + i * 4]
        if h >= 0:
            if walk:
                h = climb(h, P, bare if B[hangs + i] else bp, start, list); I[near + i * 4] = h
            N = V[bn + h * 16]; Q = V[bp + h * 16]; d = dot(P - Q, N)
            # A skirt hangs across the gap between the legs, so the inside of a thigh has no say in where it goes.
            if d < thick and d > -0.06 and not (open and x_(N) * (-1.0 if x_(Q) < 0 else 1.0) < -0.3):
                pen = thick - d; P += N * pen
                if rare > 1: # pushed out, and stopped, but not sent flying
                    was += N * max(0, dot(P - was, N)); V[prev + o] = was
                T = P - was; T = T - N * dot(T, N); t = sqrt(dot(T, T))
                if t > 1e-9:
                    P = P - T * min(1, grip * (pen + 1.5e-5) / t)
        if gated:
            g = I[gated + i * 4]
            if g >= 0:
                N = V[gn + g * 16]; D = P - V[gp + g * 16]; d = dot(D, N)
                if d < 0.0055 and dot(D, D) - d * d < 0.0002:
                    P += N * min(0.003, 0.0055 - d)
        P = vmax(P, floor_); D = P - was; dd = dot(D, D)
        if not (dd < most2): # too fast, or not a number at all
            if not (dd < 1e12):
                P = V[target + o]; was = P; V[prev + o] = P; D = P - P
            else:
                D = vmin(vmax(D, splat(-most)), splat(most)); P = was + D
            dd = dot(D, D)
        V[x + o] = P
        V[v + o] = D * per
        all += dd
    return all * per * per


def speed(n: i32, x: i32, prev: i32, v: i32, per: f32):
    """How fast it goes, after a step in which it wasn't kept out of anything."""
    for o in range(0, n * 16, 16):
        V[v + o] = (V[x + o] - V[prev + o]) * per


# --- The way it faces, and what is drawn ------------------------------------------------

def facing(p: i32, n: i32, tris: i32, m: i32, out: i32):
    """Which way each point faces: the average of the triangles round it, the bigger ones counting for more."""
    zero = vec(0.0, 0.0, 0.0)
    for o in range(out, out + n * 16, 16):
        V[o] = zero
    for t in range(tris, tris + m * 12, 12):
        a = I[t]; b = I[t + 4]; c = I[t + 8]; P = V[p + a]; N = cross(V[p + b] - P, V[p + c] - P)
        V[out + a] = V[out + a] + N
        V[out + b] = V[out + b] + N
        V[out + c] = V[out + c] + N
    for o in range(out, out + n * 16, 16):
        N = V[o]; l = sqrt(dot(N, N))
        if l > 0:
            V[o] = N / l


def copy(a: i32, b: i32, n: i32):
    for o in range(0, n * 16, 16):
        V[b + o] = V[a + o]


def ease(q: i32, n: i32, first: i32, near: i32, pull: i32, s: i32, times: i32):
    """Even out sharp points where folds meet: draw every point in towards those round it, then let it out again by a little more."""
    for t in range(times * 2):
        by = -0.53 if t & 1 else 0.5
        for i in range(n):
            S = vec(0.0, 0.0, 0.0); e = I[first + i * 4 + 4]
            for k in range(near + I[first + i * 4] * 4, near + e * 4, 4):
                S += V[q + I[k]]
            V[s + i * 16] = S * F[pull + i * 4]
        for i in range(n):
            if F[pull + i * 4] > 0:
                P = V[q + i * 16]
                V[q + i * 16] = P + (V[s + i * 16] - P) * by


def finer(p: i32, out: i32, n: i32, e: i32, m: i32, share: i32, rim: i32, r: i32):
    """One round of Loop subdivision. `e` is the edges: both ends, and the points across from them on either side, or -1. `share` is what each point keeps of itself, and what it gets of a neighbour."""
    for i in range(n):
        V[out + i * 16] = V[p + i * 16] * F[share + i * 8]
    for i in range(m):
        q = e + i * 16; a = I[q]; b = I[q + 4]; c = I[q + 8]; d = I[q + 12]; P = V[p + a]; Q = V[p + b]; S = P + Q
        V[out + a] = V[out + a] + Q * F[share + (a >> 1) + 4]
        V[out + b] = V[out + b] + P * F[share + (b >> 1) + 4]
        if d < 0:
            V[out + (n + i) * 16] = S * 0.5
        else:
            V[out + (n + i) * 16] = S * 0.375 + (V[p + c] + V[p + d]) * 0.125
    for i in range(r):
        q = rim + i * 12; a = I[q]
        V[out + a] = V[p + a] * 0.75 + (V[p + I[q + 4]] + V[p + I[q + 8]]) * 0.125


def under_edge(p: i32, nor: i32, lip: i32, m: i32, flat: i32, thick: f32):
    """Turn the lips under by the thickness of the cloth and light them as a rolled edge."""
    for i in range(m):
        v = I[lip + i * 8]; o = (flat + i) * 16; N = V[nor + v]; P = V[p + v]; X = cross(V[p + I[lip + i * 8 + 4]] - P, N); l = sqrt(dot(X, X))
        V[p + o] = P - N * thick
        V[nor + o] = X / (l if l > 0 else 1.0)


def spread(f: i32, e: i32, m: i32, n: i32, share: i32, s: i32, times: i32):
    """Blend something over the cloth, each point with those it is linked to."""
    for t in range(times):
        copy(f, s, n)
        for q in range(e, e + m * 16, 16):
            a = I[q]; b = I[q + 4]
            V[s + a] = V[s + a] + V[f + b]
            V[s + b] = V[s + b] + V[f + a]
        for i in range(n):
            V[f + i * 16] = V[s + i * 16] * F[share + i * 4]


def pack(p: i32, out: i32, n: i32):
    """Four numbers a point to three. The last of each is written over by the next, so there has to be room for one more."""
    for i in range(n):
        V3 = V[p + i * 16]; o = out + i * 12
        F[o] = x_(V3); F[o + 4] = y_(V3); F[o + 8] = z_(V3)


def unpack(p: i32, out: i32, n: i32):
    for i in range(n):
        o = p + i * 12
        V[out + i * 16] = vec(F[o], F[o + 4], F[o + 8])


def unit(v: v4) -> v4:
    l = sqrt(dot(v, v))
    return v / (l if l > 0 else 1.0)


def go_with(n: i32, tie: i32, share: i32, old: i32, new: i32, x: i32, out: i32):
    """How far each point of cloth goes if it is carried and turned by the three skin points it is tied to."""
    for i in range(n):
        q = tie + i * 12; w = share + i * 12; a = I[q]; b = I[q + 4]; c = I[q + 8]; A0 = V[old + a]; A1 = V[new + a]; E0 = V[old + b] - A0; E1 = V[new + b] - A1; G0 = V[old + c] - A0; G1 = V[new + c] - A1
        X = V[x + i * 16]; R = X - A0 - E0 * F[w + 4] - G0 * F[w + 8]; T0 = unit(E0); N0 = unit(cross(E0, G0)); T1 = unit(E1); N1 = unit(cross(E1, G1)); Y = A1 + E1 * F[w + 4] + G1 * F[w + 8]
        if dot(N0, N0) > 0.5 and dot(N1, N1) > 0.5:
            R = T1 * dot(R, T0) + N1 * dot(R, N0) + cross(N1, T1) * dot(R, cross(N0, T0))
        V[out + i * 16] = Y + R - X


def add(a: i32, b: i32, n: i32):
    for o in range(0, n * 16, 16):
        V[a + o] = V[a + o] + V[b + o]


# --- The body going into a pose, on the page itself (js/figure.js) ------------------------

def blend(n: i32, which: i32, share: i32, bones: i32, out: i32):
    """The turn and shift of every point, from the four bones it follows most (two v4 each: a dual quaternion)."""
    for i in range(n):
        q = which + i * 4; w = V[share + i * 16]; a = bones + B[q] * 32; b = bones + B[q + 1] * 32; c = bones + B[q + 2] * 32; d = bones + B[q + 3] * 32; o = out + i * 32; wx = x_(w); wy = y_(w); wz = z_(w); ww = w_(w)
        V[o] = V[a] * wx + V[b] * wy + V[c] * wz + V[d] * ww
        V[o + 16] = V[a + 16] * wx + V[b + 16] * wy + V[c + 16] * wz + V[d + 16] * ww


def carried(n: i32, turns: i32, p: i32, out: i32):
    """Every point moved by its turn and shift."""
    for i in range(n):
        q = V[turns + i * 32]; l = 1 / sqrt(dot(q, q) + w_(q) * w_(q)); q = q * l; s = V[turns + i * 32 + 16] * l; P = V[p + i * 16]; T = cross(q, P) * 2; w = w_(q)
        V[out + i * 16] = P + T * w + cross(q, T) + (s * w - q * w_(s) + cross(q, s)) * 2


def calm(N: i32, who: i32, m: i32, start: i32, to: i32, next: i32, much: i32, times: i32):
    """Even out which way the skin faces, by as much as `much` says at each place. `who` and `to` say where points are."""
    for t in range(times):
        for i in range(m):
            v = I[who + i * 4]; w = 0.75 * F[much + (v >> 2)]; S = vec(0.0, 0.0, 0.0); a = I[start + i * 4]; b = I[start + i * 4 + 4]
            for e in range(to + a * 4, to + b * 4, 4):
                S += V[N + I[e]]
            V[next + i * 16] = V[N + v] * (1 - w) + S * (w / real(b - a))
        for i in range(m):
            V[N + I[who + i * 4]] = V[next + i * 16]
    for i in range(m):
        v = N + I[who + i * 4]; P = V[v]; l = sqrt(dot(P, P))
        if l > 0:
            V[v] = P / l


def unfold(P: i32, raw: i32, even: i32, who: i32, m: i32, start: i32, to: i32, next: i32, much: i32, w: i32, times: i32) -> i32:
    """Relax skin that has folded through itself: where it faces quite another way than the skin round it. Says whether there was any."""
    any = 0
    for i in range(m):
        v = I[who + i * 4]; t = min(1, max(0, (1 - dot(V[raw + v], V[even + v]) - 0.12) / 0.25)); F[w + (v >> 2)] = t * F[much + (v >> 2)]
        if t > 0:
            any = 1
    if any == 0:
        return 0
    for k in range(5):
        for i in range(m):
            s = F[w + (I[who + i * 4] >> 2)]
            for e in range(to + I[start + i * 4] * 4, to + I[start + i * 4 + 4] * 4, 4):
                s = max(s, F[w + (I[e] >> 2)] * 0.85)
            F[next + i * 4] = s
        for i in range(m):
            F[w + (I[who + i * 4] >> 2)] = F[next + i * 4]
    for r in range(times):
        for i in range(m):
            v = I[who + i * 4]; f = 0.7 * F[w + (v >> 2)]
            if f < 0.01:
                continue
            S = vec(0.0, 0.0, 0.0); a = I[start + i * 4]; b = I[start + i * 4 + 4]
            for e in range(to + a * 4, to + b * 4, 4):
                S += V[P + I[e]]
            V[next + i * 16] = V[P + v] * (1 - f) + S * (f / real(b - a))
        for i in range(m):
            v = I[who + i * 4]
            if F[w + (v >> 2)] * 0.7 >= 0.01:
                V[P + v] = V[next + i * 16]
    return 1


def between(a: i32, b: i32, out: i32, n: i32, t: f32):
    """Part of the way from one list of numbers to another, for the pictures in between (js/between.js)."""
    for o in range(0, n * 4, 16):
        P = V[a + o]; V[out + o] = P + (V[b + o] - P) * t


# --- The torn bands on the shredded jeans (js/shreds.js) ----------------------------------

def laid(S: i32, who: i32, share: i32, P: i32, N: i32, base: i32, free: i32, up: i32):
    """Where each spot of a band is on the cloth, from the three points round it. Those come three numbers a point."""
    for s in range(S):
        q = who + s * 12; w = share + s * 12; a = I[q]; b = I[q + 4]; c = I[q + 8]; x = F[w]; y = F[w + 4]; z = F[w + 8]; o = s * 16; X = V[P + a] * x + V[P + b] * y + V[P + c] * z
        V[base + o] = X; V[free + o] = X; V[up + o] = V[N + a] * x + V[N + b] * y + V[N + c] * z


def straighter(X: i32, a: i32, b: i32, times: i32):
    for t in range(times):
        x = V[X + a]
        for i in range(a + 16, b, 16):
            u = V[X + i]; V[X + i] = (x + u * 2 + V[X + i + 16]) * 0.25; x = u


def bands(runs: i32, m: i32, base: i32, free: i32, up: i32, frame: i32, first: i32, shape: i32, p: i32, q: i32):
    """Pull each band out straighter than the folds beneath it, but never into them, and set its rings along it. `runs` says where each starts and ends, and how many rounds of pulling it gets."""
    for r in range(runs, runs + m * 12, 12):
        a = I[r]; b = I[r + 4]
        straighter(free, a, b, I[r + 8]); straighter(up, a, b, I[r + 8])
        for i in range(a, b + 16, 16):
            u = unit(V[up + i]); V[up + i] = u; h = dot(V[base + i] - V[free + i], u)
            if h > 0:
                V[free + i] = V[free + i] + u * h
        for i in range(a, b + 16, 16):
            e = a if i == a else i - 16; g = b if i == b else i + 16; t = unit(V[free + g] - V[free + e]); u = V[up + i]; u = unit(u - t * dot(u, t)); c = cross(u, t); X = V[free + i]
            V[frame + i * 2] = c; V[frame + i * 2 + 16] = u
            for v in range(I[first + (i >> 2)], I[first + (i >> 2) + 4]):
                L = V[shape + v * 16]; Y = X + c * x_(L) + u * y_(L); Z = c * z_(L) + u * w_(L); o = v * 12
                F[p + o] = x_(Y); F[p + o + 4] = y_(Y); F[p + o + 8] = z_(Y); F[q + o] = x_(Z); F[q + o + 4] = y_(Z); F[q + o + 8] = z_(Z)


def shade(dim: i32, m: i32, width: i32, base: i32, frame: i32, d: i32):
    for n in range(m):
        s = I[dim + n * 4]; w = F[width + s * 4] * 0.42 + 0.0032
        for k in range(5):
            Y = V[base + s * 16] + V[frame + s * 32] * (real(k - 2) * w + 0.0035) + V[frame + s * 32 + 16] * 0.0018; o = d + (n * 5 + k) * 12
            F[o] = x_(Y); F[o + 4] = y_(Y); F[o + 8] = z_(Y)
