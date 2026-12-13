import { LoginForm } from "./login-form";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <main className="flex min-h-screen items-center justify-center bg-brand-soft px-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand text-2xl font-bold text-white">A</div>
          <h1 className="text-2xl font-bold text-brand-dark">ASALvest</h1>
          <p className="text-sm text-slate-600">Climate-smart livestock fattening, Garissa</p>
        </div>
        <LoginForm initialError={error === "no-profile" ? "Your login has no ASALvest profile yet. Ask an ASALvest admin to set it up." : undefined} />
        <p className="mt-4 text-center text-sm text-slate-600">
          Are you a member? <a href="/member" className="font-medium text-brand underline-offset-2 hover:underline">See your animals here</a> with your phone and ear tag or PIN.
        </p>
      </div>
    </main>
  );
}
