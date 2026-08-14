import "server-only";
import { cache } from "react";
import { auth } from "@/auth";
import { connectDB } from "@/lib/mongodb";
import { Member, type MemberDoc } from "@/models/Member";

/**
 * Resolves the logged-in Member document from the session, hitting the DB
 * rather than trusting the JWT alone — this is the source of truth every
 * protected route/action in this project should call to authorize a request.
 * Memoized per-request via React's cache().
 */
export const getCurrentMember = cache(
  async (): Promise<MemberDoc | null> => {
    const session = await auth();
    if (!session?.user?.id) return null;

    await connectDB();
    const member = await Member.findById(session.user.id).lean<MemberDoc>();
    return member ?? null;
  }
);
