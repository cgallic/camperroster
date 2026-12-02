"use client";

import { useEffect } from "react";
import posthog from "posthog-js";

/**
 * Ties a signed-in staff member's events to their user id and active camp.
 * No email or name is sent: PostHog only ever sees the ids and the role.
 */
export default function StaffIdentify({
  userId,
  campId,
  role,
  isDemo,
}: {
  userId: string;
  campId: string | null;
  role: string | null;
  isDemo: boolean;
}) {
  useEffect(() => {
    let tries = 0;
    const run = () => {
      if (!posthog.__loaded) {
        if (tries++ < 20) setTimeout(run, 250);
        return;
      }
      posthog.identify(userId, { role, camp_id: campId, is_demo: isDemo });
      posthog.register({ camp_id: campId, staff_role: role, is_demo: isDemo });
    };
    run();
  }, [userId, campId, role, isDemo]);
  return null;
}
