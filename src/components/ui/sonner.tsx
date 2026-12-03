import { Toaster as Sonner, toast } from "sonner";
import { useTheme } from "next-themes";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = ({ ...props }: ToasterProps) => {
  const { resolvedTheme, theme } = useTheme();
  return (
    <Sonner
      theme={(resolvedTheme ?? theme) === "light" ? "light" : "dark"}
      visibleToasts={3}
      className="toaster group"
      toastOptions={{
        classNames: {
          toast:
            "group toast group-[.toaster]:bg-card group-[.toaster]:text-foreground group-[.toaster]:border group-[.toaster]:border-border rounded-lg shadow-lg break-words [overflow-wrap:anywhere]",
          description: "group-[.toast]:text-muted-foreground",
          actionButton: "group-[.toast]:bg-primary group-[.toast]:text-primary-foreground min-h-11 whitespace-normal",
          cancelButton: "group-[.toast]:bg-muted group-[.toast]:text-muted-foreground min-h-11 whitespace-normal",
        },
      }}
      {...props}
    />
  );
};

export { Toaster, toast };
