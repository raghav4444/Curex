import * as React from "react";
import { cn } from "./cn";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "emerald" | "citrus" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", type = "button", ...props }, ref) => {
    const base =
      "inline-flex items-center justify-center gap-2 font-medium whitespace-nowrap select-none cursor-pointer transition-[transform,background-color,border-color,color,opacity] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E7967]";

    const variants: Record<NonNullable<ButtonProps["variant"]>, string> = {
      primary:
        "bg-[#071D1A] text-[#EFF8F4] hover:bg-[#0D302B] dark:bg-[#EFF8F4] dark:text-[#071D1A] dark:hover:bg-[#D9EFE6]",
      emerald:
        "bg-[#0E7967] text-white hover:bg-[#0A6253] dark:bg-[#199982] dark:text-[#061311] dark:hover:bg-[#22B59A]",
      citrus:
        "bg-[#C7F36B] text-[#071D1A] hover:bg-[#BAE859]",
      secondary:
        "bg-white text-[#071D1A] border border-[#D4E4DC] hover:bg-[#F3F9F6] dark:bg-[#0F2621] dark:text-[#EFF8F4] dark:border-[#1E3F38] dark:hover:bg-[#15322C]",
      ghost:
        "bg-transparent text-[#2B4740] hover:bg-[#E7F2EC] dark:text-[#B9D1CA] dark:hover:bg-[#132E28]",
      danger:
        "bg-[#C93B2B] text-white hover:bg-[#AF3123]",
    };

    const sizes: Record<NonNullable<ButtonProps["size"]>, string> = {
      sm: "h-8 px-3 text-[13px] rounded-lg",
      md: "h-9.5 px-4 text-[14px] rounded-xl",
      lg: "h-11 px-5 text-[15px] rounded-full",
    };

    return (
      <button
        ref={ref}
        type={type}
        className={cn(base, variants[variant], sizes[size], className)}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";
