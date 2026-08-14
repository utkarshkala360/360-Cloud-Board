import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { connectDB } from "@/lib/mongodb";
import { Member, type OrgRole } from "@/models/Member";
import { bootstrapMember } from "@/lib/org-bootstrap";

const credentialsSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt" },
  secret: process.env.NEXTAUTH_SECRET,
  pages: {
    signIn: "/login",
  },
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    }),
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(raw) {
        const parsed = credentialsSchema.safeParse(raw);
        if (!parsed.success) return null;
        const { email, password } = parsed.data;

        await connectDB();
        const member = await Member.findOne({ email });
        if (!member?.passwordHash) return null;

        const valid = await bcrypt.compare(password, member.passwordHash);
        if (!valid) return null;

        return {
          id: member._id.toString(),
          name: member.name,
          email: member.email,
        };
      },
    }),
  ],
  callbacks: {
    // Bootstraps a Member for a Google identity the first time it signs in.
    // Credentials members already exist by the time authorize() succeeds.
    async signIn({ user, account }) {
      if (account?.provider !== "google") return true;

      const email = user.email?.toLowerCase();
      if (!email) return false;

      await connectDB();
      let member = await Member.findOne({ email });
      if (!member) {
        member = await bootstrapMember({ name: user.name ?? email, email });
      }
      user.id = member._id.toString();
      return true;
    },
    async jwt({ token, user }) {
      if (user?.id) {
        await connectDB();
        const member = await Member.findById(user.id).lean();
        if (member) {
          token.memberId = member._id.toString();
          token.organizationId = member.organizationId.toString();
          token.orgRole = member.orgRole;
          token.name = member.name;
          token.email = member.email;
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user && token.memberId) {
        session.user.id = token.memberId as string;
        session.user.organizationId = (token.organizationId as string) ?? "";
        session.user.orgRole = (token.orgRole as OrgRole) ?? "member";
      }
      return session;
    },
  },
});
