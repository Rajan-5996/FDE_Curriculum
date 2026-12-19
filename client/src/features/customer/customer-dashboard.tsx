import { ChatPanel } from "@/features/customer/chat-panel";
import { RequestsCard } from "@/features/customer/requests-card";
import { Card, CardBody } from "@/components/ui/card";
import { getPending } from "@/lib/data";
import type { SessionUser } from "@/lib/types";

/** What a customer sees: the assistant, and their own requests. */
export async function CustomerDashboard({ user }: { user: SessionUser }) {
  const pending = await getPending();
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-balance sm:text-[1.75rem]">
          Hello, {user.username}
        </h1>
        <p className="text-[15px] text-subtle">
          Ask the assistant about your orders and refunds. Anything that changes
          your account needs your OK first.
        </p>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <ChatPanel />
        </div>
        <aside className="space-y-6 lg:col-span-4">
          <RequestsCard items={pending} />
          <Card>
            <CardBody className="space-y-3">
              <p className="text-[15px] font-semibold tracking-tight">
                Good to know
              </p>
              <ul className="list-disc space-y-2.5 pl-4 text-sm text-pretty text-subtle marker:text-faint">
                <li>
                  Refunds are checked against our policy, then approved by our
                  team.
                </li>
                <li>Tickets are raised only after you confirm them.</li>
                <li>
                  Start a new chat any time from the top of the assistant panel.
                </li>
              </ul>
            </CardBody>
          </Card>
        </aside>
      </div>
    </div>
  );
}
