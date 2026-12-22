/**
 * Decorative artwork behind the sidebar: soft glows, concentric rings and flowing lines.
 * Pure SVG and CSS, no ids, so it can appear in the sidebar and in the mobile drawer at once.
 * It never takes clicks; put the real content in a `relative z-10` layer above it.
 */
export function SideGraphics() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {/* glows */}
      <div className="absolute top-1/2 -left-32 size-72 rounded-full bg-[radial-gradient(circle,oklch(0.75_0.15_250/0.28),transparent_65%)]" />
      <div className="absolute -right-20 -bottom-20 size-80 rounded-full bg-[radial-gradient(circle,oklch(0.8_0.13_200/0.4),transparent_65%)]" />

      {/* rings, bottom left */}
      <svg
        viewBox="0 0 400 400"
        className="absolute -bottom-24 -left-28 w-[24rem] text-white"
        fill="none"
        stroke="currentColor"
      >
        {[50, 90, 130, 170, 210].map((r, i) => (
          <circle
            key={r}
            cx="200"
            cy="200"
            r={r}
            strokeWidth="1.25"
            opacity={0.22 - i * 0.03}
          />
        ))}
        <circle cx="200" cy="200" r="22" fill="currentColor" opacity="0.12" />
      </svg>

      {/* flowing lines across the middle */}
      <svg
        viewBox="0 0 240 240"
        preserveAspectRatio="none"
        className="absolute inset-x-0 top-[38%] h-56 w-full text-white"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
      >
        <path
          d="M-10 150 C 40 60, 90 200, 140 110 S 220 70, 260 120"
          strokeWidth="1.5"
          opacity="0.2"
        />
        <path
          d="M-10 175 C 50 90, 100 220, 150 135 S 225 100, 260 150"
          strokeWidth="1.5"
          opacity="0.14"
        />
        <path
          d="M-10 200 C 60 120, 110 235, 160 160 S 230 130, 260 180"
          strokeWidth="1.5"
          opacity="0.09"
        />
      </svg>
    </div>
  );
}
