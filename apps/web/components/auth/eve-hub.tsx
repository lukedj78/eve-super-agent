// The brand mark of the access boards: Eve in the highlighter yellow, its six tools on spokes around it (mail,
// calendar, code, channels, files, web). Our own drawing, decorative: the page's heading already says what it is.
const TOOLS = ["M", "C", "{}", "#", "F", "W"] as const
const CENTRE = 180
const ORBIT = 132
const TILE = 64

const at = (index: number) => {
  const angle = ((index * 60 - 90) * Math.PI) / 180
  return {
    x: CENTRE + ORBIT * Math.cos(angle),
    y: CENTRE + ORBIT * Math.sin(angle),
  }
}

export function EveHub({
  label,
  className,
}: Readonly<{ label: string; className?: string }>) {
  return (
    <svg
      viewBox="0 0 360 360"
      aria-hidden
      focusable="false"
      className={className}
    >
      <circle
        cx={CENTRE}
        cy={CENTRE}
        r={ORBIT}
        fill="none"
        stroke="var(--border-muted)"
        strokeDasharray="2 6"
      />
      {TOOLS.map((tool, index) => {
        const { x, y } = at(index)
        return (
          <line
            key={tool}
            x1={CENTRE}
            y1={CENTRE}
            x2={x}
            y2={y}
            stroke="var(--border)"
            strokeWidth={1.5}
          />
        )
      })}
      <circle cx={CENTRE} cy={CENTRE} r={74} fill="var(--brand)" />
      <text
        x={CENTRE}
        y={CENTRE}
        textAnchor="middle"
        dominantBaseline="central"
        fill="var(--brand-foreground)"
        fontSize={44}
        letterSpacing="-0.02em"
        fontFamily="var(--font-sans)"
      >
        {label}
      </text>
      {TOOLS.map((tool, index) => {
        const { x, y } = at(index)
        return (
          <g key={tool}>
            <rect
              x={x - TILE / 2}
              y={y - TILE / 2}
              width={TILE}
              height={TILE}
              rx={12}
              fill="var(--popover)"
              stroke="var(--border-muted)"
            />
            <text
              x={x}
              y={y}
              textAnchor="middle"
              dominantBaseline="central"
              fill="var(--foreground)"
              fontSize={20}
              fontFamily="var(--font-sans)"
            >
              {tool}
            </text>
          </g>
        )
      })}
    </svg>
  )
}
