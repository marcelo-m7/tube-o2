import { cn } from "@/lib/utils";

function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("o2-skeleton bg-muted", className)} {...props} />;
}

export { Skeleton };
