import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { LoginForm } from "./login-form";

export const metadata = { title: "Sign in" };

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/admin");
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/proper-pizza-logo.webp" alt="Proper Pizza" width={72} height={72} className="mx-auto h-18 w-18" />
        <h1 className="font-display mt-4 text-center text-3xl">Catering admin</h1>
        <LoginForm />
        <p className="mt-6 text-center text-sm text-forno-soft">Each person has their own login. Never share passwords.</p>
      </div>
    </div>
  );
}
