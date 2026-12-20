// Decorative hero illustration: a rainforest canopy, the habitat that palm
// plantations replace. Emergent trees rise above layers of canopy in front
// of a shelf-label-yellow sun; crowns, vines and foreground leaves move
// gently (see .canopy-* in index.css). Motion stops for people who ask for
// reduced motion.

type Pt = [number, number]
const fmt = (n: number) => Math.round(n * 10) / 10

/** Repeatable pseudo-random numbers, so the picture is the same on every load. */
function seq(seed: number) {
  let s = seed
  return () => {
    s = (s * 9301 + 49297) % 233280
    return s / 233280
  }
}

/** A rolling band of canopy: overlapping round crowns along a line. */
function band(y: number, size: number, seed: number): { cx: number; cy: number; r: number }[] {
  const rnd = seq(seed)
  const out: { cx: number; cy: number; r: number }[] = []
  for (let x = -30; x < 640; ) {
    const r = size * (0.7 + rnd() * 0.6)
    out.push({ cx: x, cy: y + (rnd() - 0.5) * size * 0.5, r })
    x += r * (1 + rnd() * 0.3)
  }
  return out
}

/** An emergent tree's wide, flat-bottomed crown made of clustered lobes. */
function crownLobes(width: number, seed: number): { cx: number; cy: number; r: number }[] {
  const rnd = seq(seed)
  const lobes: { cx: number; cy: number; r: number }[] = []
  const n = 9
  for (let i = 0; i < n; i++) {
    const a = Math.PI + (Math.PI * (i + 0.5)) / n
    lobes.push({
      cx: Math.cos(a) * width * 0.42,
      cy: Math.sin(a) * width * 0.2,
      r: width * (0.13 + rnd() * 0.07),
    })
  }
  lobes.push({ cx: 0, cy: -width * 0.08, r: width * 0.2 })
  return lobes
}

type Emergent = { base: Pt; top: Pt; width: number; bend: number; seed: number; duration: number; delay: number }

const EMERGENTS: Emergent[] = [
  { base: [175, 430], top: [185, 170], width: 170, bend: -14, seed: 3, duration: 7.5, delay: -2 },
  { base: [455, 430], top: [445, 112], width: 215, bend: 16, seed: 11, duration: 8.5, delay: 0 },
]

/** A trunk that forks into two limbs under the crown, drawn as strokes. */
function trunk(t: Emergent): { stem: string; limbs: string } {
  const [bx, by] = t.base
  const [tx, ty] = t.top
  const fork: Pt = [tx + t.bend * 0.3, ty + (by - ty) * 0.25]
  const stem = `M${bx} ${by}Q${bx + t.bend} ${fmt((by + fork[1]) / 2)} ${fmt(fork[0])} ${fmt(fork[1])}`
  const limbs =
    `M${fmt(fork[0])} ${fmt(fork[1])}Q${fmt(fork[0] - t.width * 0.08)} ${fmt(ty + 30)} ${fmt(tx - t.width * 0.24)} ${ty + 4}` +
    `M${fmt(fork[0])} ${fmt(fork[1])}Q${fmt(fork[0] + t.width * 0.08)} ${fmt(ty + 30)} ${fmt(tx + t.width * 0.22)} ${ty + 4}` +
    `M${fmt(fork[0])} ${fmt(fork[1])}L${tx} ${ty + 4}`
  return { stem, limbs }
}

/** A hanging vine with small paired leaves. */
function vine(x: number, y: number, length: number): { stem: string; leaves: Pt[] } {
  const stem = `M${x} ${y}Q${x + 8} ${y + length * 0.5} ${x - 2} ${y + length}`
  const leaves: Pt[] = []
  for (let i = 1; i <= 5; i++) {
    const t = i / 6
    leaves.push([x + 8 * 2 * (1 - t) * t - 2 * t * t, y + length * t])
  }
  return { stem, leaves }
}

/** A large foreground leaf (banana-leaf shape) with a midrib. */
function bigLeaf(length: number, width: number): { blade: string; rib: string } {
  const blade = `M0 0C${width} ${-length * 0.2} ${width * 0.8} ${-length * 0.85} 0 ${-length}C${-width * 0.8} ${-length * 0.85} ${-width} ${-length * 0.2} 0 0Z`
  const rib = `M0 0L0 ${-length * 0.96}`
  return { blade, rib }
}

const C = {
  mist: '#dbe9df',
  far: '#b9d6c4',
  mid: '#7fb595',
  near: '#2f8a5e',
  deep: '#1d6a46',
  dark: '#144d33',
  trunk: '#4a5a51',
}

export function CanopyScene({ className = '' }: { className?: string }) {
  const far = band(318, 30, 5)
  const mid = band(352, 34, 17)
  const near = band(392, 38, 29)
  const leafA = bigLeaf(150, 46)
  const leafB = bigLeaf(120, 38)

  return (
    <svg viewBox="0 0 600 430" className={className} aria-hidden="true" focusable="false">
      <circle cx="330" cy="150" r="86" fill="var(--color-ticket)" />

      <g className="canopy-drift" style={{ animationDuration: '14s' }}>
        {far.map((c, i) => (
          <circle key={i} cx={fmt(c.cx)} cy={fmt(c.cy)} r={fmt(c.r)} fill={C.far} />
        ))}
        <rect x="-40" y="318" width="700" height="120" fill={C.far} />
      </g>

      {EMERGENTS.map((t, i) => (
        <g
          key={i}
          className="canopy-tree"
          style={{ transformOrigin: `${t.base[0]}px ${t.base[1]}px`, animationDuration: `${t.duration}s`, animationDelay: `${t.delay}s` }}
        >
          <path d={trunk(t).stem} fill="none" stroke={C.trunk} strokeWidth="13" strokeLinecap="round" />
          <path d={trunk(t).limbs} fill="none" stroke={C.trunk} strokeWidth="6" strokeLinecap="round" />
          <g
            className="canopy-crown"
            style={{ transformOrigin: `${t.top[0]}px ${t.top[1]}px`, animationDuration: `${t.duration * 0.6}s`, animationDelay: `${t.delay}s` }}
          >
            <g transform={`translate(${t.top[0]} ${t.top[1]})`}>
              <ellipse cx="0" cy="6" rx={t.width * 0.5} ry={t.width * 0.1} fill={C.dark} />
              {crownLobes(t.width, t.seed).map((l, j) => (
                <circle key={j} cx={fmt(l.cx)} cy={fmt(l.cy + 4)} r={fmt(l.r)} fill={C.deep} />
              ))}
              {crownLobes(t.width, t.seed).map((l, j) => (
                <circle key={j} cx={fmt(l.cx - 3)} cy={fmt(l.cy - 3)} r={fmt(l.r * 0.86)} fill={C.near} />
              ))}
            </g>
            {i === 1 &&
              [-60, -22, 34, 70].map((dx, k) => {
                const v = vine(t.top[0] + dx, t.top[1] + 14, 60 + ((k * 23) % 40))
                return (
                  <g
                    key={k}
                    className="canopy-vine"
                    style={{ transformOrigin: `${t.top[0] + dx}px ${t.top[1] + 14}px`, animationDelay: `${-k * 0.9}s` }}
                  >
                    <path d={v.stem} fill="none" stroke={C.dark} strokeWidth="1.6" />
                    {v.leaves.map(([x, y], n) => (
                      <ellipse key={n} cx={fmt(x + (n % 2 ? 4 : -4))} cy={fmt(y)} rx="4" ry="2.2" fill={C.deep} transform={`rotate(${n % 2 ? 30 : -30} ${fmt(x)} ${fmt(y)})`} />
                    ))}
                  </g>
                )
              })}
          </g>
        </g>
      ))}

      <g className="canopy-drift" style={{ animationDuration: '11s', animationDelay: '-4s' }}>
        {mid.map((c, i) => (
          <circle key={i} cx={fmt(c.cx)} cy={fmt(c.cy)} r={fmt(c.r)} fill={C.mid} />
        ))}
        <rect x="-40" y="352" width="700" height="90" fill={C.mid} />
      </g>
      <g className="canopy-drift" style={{ animationDuration: '9s', animationDelay: '-2s' }}>
        {near.map((c, i) => (
          <circle key={i} cx={fmt(c.cx)} cy={fmt(c.cy)} r={fmt(c.r)} fill={C.near} />
        ))}
        <rect x="-40" y="392" width="700" height="50" fill={C.near} />
      </g>

      {/* Two large leaves fanning up between the trees, in front of the canopy. */}
      <g className="canopy-leaf" style={{ transformOrigin: '318px 440px', animationDuration: '4.6s' }}>
        <g transform="translate(318 440) rotate(-24)">
          <path d={leafA.blade} fill={C.deep} />
          <path d={leafA.rib} stroke={C.mid} strokeWidth="2" />
        </g>
        <g transform="translate(326 440) rotate(20)">
          <path d={leafB.blade} fill={C.dark} />
          <path d={leafB.rib} stroke={C.near} strokeWidth="2" />
        </g>
      </g>
    </svg>
  )
}
