import { NextResponse } from "next/server";
import { z } from "zod";
import { isSetupIncompleteError, listMyCamps, setupIncompleteResponse, unauthorizedResponse, type Role } from "@/lib/auth";
import { ACTIVE_CAMP_COOKIE, ACTIVE_CAMP_COOKIE_OPTIONS } from "@/lib/active-camp";
import { homeForRole } from "@/lib/staff-navigation";

const BodySchema = z.object({ campId: z.string().uuid() });

/**
 * Switch the camp a multi-camp account is acting for. The cookie is set only
 * after confirming the caller has a camp_members row for that camp, and
 * getCurrentCamp() checks membership again on every read.
 */
export async function POST(req: Request) {
  const parsed = BodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ success: false, error: "invalid_camp", message: "Choose a camp." }, { status: 400 });
  }

  let camps;
  try {
    camps = await listMyCamps();
  } catch (err) {
    if (isSetupIncompleteError(err)) return setupIncompleteResponse(err);
    throw err;
  }
  if (camps.length === 0) return unauthorizedResponse();

  const wanted = parsed.data.campId.toLowerCase();
  const camp = camps.find((c) => c.campId.toLowerCase() === wanted);
  if (!camp) {
    return NextResponse.json(
      { success: false, error: "not_a_member", message: "Your account is not on that camp's team." },
      { status: 403 }
    );
  }

  const response = NextResponse.json({
    success: true,
    camp: { campId: camp.campId, campName: camp.campName, slug: camp.slug, role: camp.role },
    redirectTo: homeForRole(camp.role as Role),
  });
  response.cookies.set(ACTIVE_CAMP_COOKIE, camp.campId, ACTIVE_CAMP_COOKIE_OPTIONS);
  return response;
}
