// A link inside running text stays underlined; names in tables and feeds do not.
export const linkClass = "font-medium text-brand underline underline-offset-4";
export const recordLinkClass = "font-medium text-foreground underline-offset-4 hover:text-brand hover:underline";

// Inside a container narrower than 896px each row becomes a labelled block, so
// nothing scrolls sideways. Wrap the table in an element with the @container class.
export const table = {
  root: "w-full text-left @max-4xl:block",
  head: "border-b text-xs text-muted-foreground @max-4xl:sr-only",
  th: "px-2 py-2 font-medium",
  body: "@max-4xl:block",
  row: "border-b border-border/60 last:border-0 @max-4xl:block @max-4xl:py-3",
  cell: "px-2 py-3 align-top @max-4xl:flex @max-4xl:items-start @max-4xl:justify-between @max-4xl:gap-4 @max-4xl:px-0 @max-4xl:py-1 @max-4xl:before:shrink-0 @max-4xl:before:text-xs @max-4xl:before:text-muted-foreground @max-4xl:before:content-[attr(data-label)]",
};

// A conventional table that scrolls both ways inside its own pane.
export const scrollTable = {
  root: "w-full min-w-[64rem] text-left",
  head: "text-xs text-muted-foreground",
  th: "sticky top-0 z-10 border-b bg-card px-2 py-2 font-medium first:pl-4",
  body: "",
  row: "border-b border-border/60 last:border-0",
  cell: "px-2 py-3 align-top first:pl-4",
};
