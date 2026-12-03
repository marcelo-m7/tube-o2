import { NavLink as RouterNavLink, NavLinkProps, useLocation } from "react-router-dom";
import { forwardRef, useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { prefetchDiscoveryRoute } from "@/shared/lib/discoveryRouteLoaders";

interface NavLinkCompatProps extends Omit<NavLinkProps, "className"> {
  className?: string;
  activeClassName?: string;
  pendingClassName?: string;
  /** Opt in only on the primary navigation, not every content link. */
  preloadOnIntent?: boolean;
}

const NavLink = forwardRef<HTMLAnchorElement, NavLinkCompatProps>(
  ({ className, activeClassName, pendingClassName, to, preloadOnIntent, onPointerEnter, onPointerLeave, onFocus, ...props }, ref) => {
    const { pathname } = useLocation();
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const target = preloadOnIntent && typeof to === "string" && to !== pathname ? to : null;

    function cancelHover() {
      if (timer.current !== null) clearTimeout(timer.current);
      timer.current = null;
    }

    useEffect(() => () => {
      if (timer.current !== null) clearTimeout(timer.current);
      timer.current = null;
    }, [target]);

    return (
      <RouterNavLink
        ref={ref}
        to={to}
        className={({ isActive, isPending }) =>
          cn(className, isActive && activeClassName, isPending && pendingClassName)
        }
        {...props}
        onPointerEnter={event => {
          onPointerEnter?.(event);
          if (!target || event.defaultPrevented || event.pointerType !== 'mouse') return;
          cancelHover();
          timer.current = setTimeout(() => {
            timer.current = null;
            prefetchDiscoveryRoute(target);
          }, 150);
        }}
        onPointerLeave={event => {
          cancelHover();
          onPointerLeave?.(event);
        }}
        onFocus={event => {
          onFocus?.(event);
          if (target && !event.defaultPrevented && event.currentTarget.matches(':focus-visible')) {
            prefetchDiscoveryRoute(target);
          }
        }}
      />
    );
  },
);

NavLink.displayName = "NavLink";

export { NavLink };
