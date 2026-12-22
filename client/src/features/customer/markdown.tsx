import { Fragment, type ReactNode } from "react";

/** Bold, italic and `code` inside a line. No raw HTML is ever rendered. */
function inline(text: string): ReactNode[] {
  return text
    .split(/(\*\*[^*]+\*\*|`[^`]+`|(?<![*\w])\*[^*\s][^*]*\*(?![*\w]))/g)
    .map((part, i) => {
      if (part.startsWith("**") && part.endsWith("**") && part.length > 4)
        return <strong key={i}>{part.slice(2, -2)}</strong>;
      if (part.startsWith("`") && part.endsWith("`") && part.length > 2)
        return (
          <code
            key={i}
            className="rounded bg-surface px-1 py-0.5 font-mono text-[0.85em]"
          >
            {part.slice(1, -1)}
          </code>
        );
      if (part.startsWith("*") && part.endsWith("*") && part.length > 2)
        return <em key={i}>{part.slice(1, -1)}</em>;
      return <Fragment key={i}>{part}</Fragment>;
    });
}

type Align = "left" | "right" | "center";

/** "| a | b |" into ["a", "b"]: the outer pipes are optional. */
const cells = (line: string) =>
  line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((c) => c.trim());

const isSeparator = (line: string) =>
  /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(line) &&
  line.includes("-");

function alignOf(cell: string): Align {
  const left = cell.startsWith(":");
  const right = cell.endsWith(":");
  return left && right ? "center" : right ? "right" : "left";
}

const ALIGN = {
  left: "text-left",
  right: "text-right",
  center: "text-center",
} as const;

function Table({ lines, at }: { lines: string[]; at: number }) {
  const head = cells(lines[0]);
  const align = cells(lines[1]).map(alignOf);
  const rows = lines.slice(2).map(cells);
  return (
    <div
      key={at}
      className="scroll-soft -mx-1 overflow-x-auto rounded-lg border border-line bg-surface"
    >
      <table className="w-full min-w-max border-collapse text-[0.8125rem]">
        <thead>
          <tr className="border-b border-line bg-muted/60">
            {head.map((h, i) => (
              <th
                key={i}
                scope="col"
                className={`px-3 py-2 text-xs font-medium whitespace-nowrap text-subtle ${ALIGN[align[i] ?? "left"]}`}
              >
                {inline(h)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((row, r) => (
            <tr key={r} className="even:bg-muted/30">
              {head.map((_, i) => (
                <td
                  key={i}
                  className={`px-3 py-2 whitespace-nowrap tabular-nums ${ALIGN[align[i] ?? "left"]}`}
                >
                  {inline(row[i] ?? "")}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** The Markdown the assistant uses: paragraphs, headings, bold/italic/code, lists and tables. */
export function Markdown({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  let table: string[] = [];

  const flushList = () => {
    if (!list) return;
    const Tag = list.ordered ? "ol" : "ul";
    blocks.push(
      <Tag
        key={blocks.length}
        className={`${list.ordered ? "list-decimal" : "list-disc"} space-y-1 pl-5 marker:text-faint`}
      >
        {list.items.map((item, i) => (
          <li key={i}>{inline(item)}</li>
        ))}
      </Tag>,
    );
    list = null;
  };
  const flushTable = () => {
    if (!table.length) return;
    // A table needs its header and the --- row. Until the second line has arrived (a reply still being
    // typed), show nothing rather than a row of raw pipes.
    if (table.length >= 2 && isSeparator(table[1]))
      blocks.push(
        <Table key={blocks.length} lines={table} at={blocks.length} />,
      );
    else if (table.length >= 2)
      blocks.push(
        ...table.map((l, i) => (
          <p key={`${blocks.length}-${i}`}>{inline(l)}</p>
        )),
      );
    table = [];
  };

  for (const line of text.split("\n")) {
    if (table.length && !line.trim()) continue; // a blank line inside a table does not end it
    if (/^\s*\|/.test(line)) {
      flushList();
      table.push(line);
      continue;
    }
    flushTable();

    const heading = line.match(/^\s*#{1,4}\s+(.*)$/);
    const bullet = line.match(/^\s*[-*]\s+(.*)$/);
    const numbered = line.match(/^\s*\d+[.)]\s+(.*)$/);
    const match = bullet ?? numbered;
    if (match) {
      const ordered = Boolean(numbered) && !bullet;
      if (list && list.ordered !== ordered) flushList();
      list ??= { ordered, items: [] };
      list.items.push(match[1]);
    } else {
      flushList();
      if (heading)
        blocks.push(
          <p key={blocks.length} className="font-semibold">
            {inline(heading[1])}
          </p>,
        );
      else if (line.trim())
        blocks.push(<p key={blocks.length}>{inline(line)}</p>);
    }
  }
  flushList();
  flushTable();

  return (
    <div className="space-y-2 text-[0.9375rem] leading-relaxed">{blocks}</div>
  );
}
