import { T } from "@/components/lang";
import { PasswordForm } from "@/components/password-form";

export default function NuovaPasswordPage() {
  return (
    <div className="mx-auto max-w-md space-y-4">
      <h1 className="text-xl font-semibold"><T k="Scegli una nuova password" /></h1>
      <PasswordForm title="Nuova password" afterOk />
    </div>
  );
}
