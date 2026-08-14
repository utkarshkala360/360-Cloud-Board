import type { DefaultSession } from "next-auth";
import type { OrgRole } from "@/models/Member";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      organizationId: string;
      orgRole: OrgRole;
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    memberId?: string;
    organizationId?: string;
    orgRole?: OrgRole;
  }
}
