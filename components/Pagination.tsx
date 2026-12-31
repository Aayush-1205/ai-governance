import { ChevronLeft, ChevronRight } from "lucide-react";
import { pageItems } from "@/lib/mitigation-view";
import { Button } from "./ui/button";

export function Pagination({
  page,
  pageCount,
  onChange,
}: {
  page: number;
  pageCount: number;
  onChange: (page: number) => void;
}) {
  return (
    <nav aria-label="Pages">
      <ul className="flex flex-wrap items-center gap-1">
        <li>
          <Button variant="outline" size="sm" disabled={page === 1} onClick={() => onChange(page - 1)}>
            <ChevronLeft aria-hidden />
            Previous
          </Button>
        </li>
        {pageItems(page, pageCount).map((item, i) => (
          <li key={item === "gap" ? `gap-${i}` : item}>
            {item === "gap" ? (
              <span aria-hidden className="px-1 text-muted-foreground">
                …
              </span>
            ) : (
              <Button
                variant={item === page ? "default" : "ghost"}
                size="sm"
                aria-label={`Page ${item}`}
                aria-current={item === page ? "page" : undefined}
                onClick={() => onChange(item)}
                className="min-w-8 tabular-nums"
              >
                {item}
              </Button>
            )}
          </li>
        ))}
        <li>
          <Button variant="outline" size="sm" disabled={page === pageCount} onClick={() => onChange(page + 1)}>
            Next
            <ChevronRight aria-hidden />
          </Button>
        </li>
      </ul>
    </nav>
  );
}
