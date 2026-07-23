import { Children, cloneElement, isValidElement } from "react";
import { cn } from "@/lib/utils";

/**
 * Merges its props onto its single child instead of rendering a wrapper.
 *
 * A ~20-line stand-in for Radix's `Slot`, so `<Button asChild><Link/></Button>`
 * works without pulling in the dependency. `className` is merged; every other
 * prop from the parent wins.
 */
export function Slot({
  children,
  className,
  ...props
}: React.HTMLAttributes<HTMLElement> & { children?: React.ReactNode }) {
  const child = Children.only(children);

  if (!isValidElement<React.HTMLAttributes<HTMLElement>>(child)) {
    throw new Error("<Slot> expects a single React element child.");
  }

  return cloneElement(child, {
    ...props,
    ...child.props,
    className: cn(className, child.props.className),
  });
}
