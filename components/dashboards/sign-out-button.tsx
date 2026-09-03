import { LogOut } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { signOut } from "@/lib/auth/actions";
import { cn } from "@/lib/utils";

/**
 * Sign out as a form POST rather than a link.
 *
 * A GET link that logs you out can be triggered by any image tag on any page —
 * annoying rather than dangerous, but it is also simply the wrong verb for
 * something that changes state. The server action gives CSRF protection for
 * free.
 */
export function SignOutButton() {
  return (
    <form action={signOut}>
      <button
        type="submit"
        className={cn(buttonVariants({ variant: "secondary", size: "sm" }), "w-full")}
      >
        <LogOut aria-hidden="true" />
        Sign out
      </button>
    </form>
  );
}
