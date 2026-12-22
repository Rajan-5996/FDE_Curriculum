import { Brand } from "@/components/layout/brand";
import { ClockIcon, ShieldIcon, UsersIcon } from "@/components/ui/icons";

const POINTS = [
  {
    icon: ShieldIcon,
    title: "Every refund is approved by a person",
    text: "The assistant prepares the request. Nothing is paid out until an admin approves it.",
  },
  {
    icon: ClockIcon,
    title: "Fast answers, any hour",
    text: "Ask about an order, a refund or our policy and get a reply in seconds.",
  },
  {
    icon: UsersIcon,
    title: "Humans when you need them",
    text: "Raise a ticket from the chat and our team picks it up.",
  },
];

/** The brand panel beside the login form. Hidden on small screens, where the form gets a compact header. */
export function LoginHero() {
  return (
    <aside className="relative hidden overflow-hidden bg-[color-mix(in_oklab,var(--accent)_92%,black)] text-white lg:flex lg:flex-col lg:justify-between lg:p-14">
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[radial-gradient(60rem_40rem_at_-10%_-10%,oklch(1_0_0/0.22),transparent_60%),radial-gradient(40rem_32rem_at_110%_110%,oklch(0.2_0.1_277/0.55),transparent_60%)]"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-[0.12] [background-image:linear-gradient(oklch(1_0_0/0.6)_1px,transparent_1px),linear-gradient(90deg,oklch(1_0_0/0.6)_1px,transparent_1px)] [background-size:44px_44px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]"
      />

      <div className="relative">
        <Brand className="[&>span:first-child]:bg-white/15 [&>span:first-child]:text-white [&>span:first-child]:ring-1 [&>span:first-child]:ring-white/25" />
      </div>

      <div className="relative max-w-lg space-y-10">
        <h2 className="text-[2.5rem] font-semibold leading-[1.1] tracking-tight text-balance">
          Refunds, handled quickly and checked by a human.
        </h2>
        <ul className="space-y-6">
          {POINTS.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex gap-4">
              <span className="mt-0.5 inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/12 text-xl ring-1 ring-white/20">
                <Icon />
              </span>
              <div className="space-y-1">
                <p className="font-medium">{title}</p>
                <p className="text-sm leading-relaxed text-white/75 text-pretty">
                  {text}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <p className="relative text-[0.8125rem] text-white/60">© Refund Desk</p>
    </aside>
  );
}
