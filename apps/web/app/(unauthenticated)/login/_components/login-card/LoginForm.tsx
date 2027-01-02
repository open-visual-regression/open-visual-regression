"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { onError } from "@orpc/client";
import { useServerAction } from "@orpc/react/hooks";
import { useEffect } from "react";
import { useForm } from "react-hook-form";

import { signInInputSchema, type SignInInputSchema } from "@ovr/api/contracts/auth";
import { Button } from "@ovr/ui/components/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@ovr/ui/components/field";
import { Input } from "@ovr/ui/components/input";

import { serverClient } from "@/lib/router";

type LoginFormProps = {
  redirectPath: string;
};

export const LoginForm = ({ redirectPath }: LoginFormProps) => {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<SignInInputSchema>({
    resolver: zodResolver(signInInputSchema),
    defaultValues: { email: "", password: "" },
  });

  const { execute, status } = useServerAction(serverClient.auth.signIn, {
    interceptors: [onError((error) => setError("root", { message: error.message }))],
  });

  // Next re-renders the current page after the cookies change. Browsers that cancel it when a
  // navigation starts show an error page, so wait for it to finish.
  useEffect(() => {
    if (status === "success") {
      window.location.assign(redirectPath);
    }
  }, [status, redirectPath]);

  const isPending = status === "pending" || status === "success";

  return (
    <form method="post" onSubmit={handleSubmit((values) => execute(values))} noValidate>
      <FieldGroup>
        <Field data-invalid={!!errors.email}>
          <FieldLabel htmlFor="email">email</FieldLabel>
          <Input
            id="email"
            type="email"
            placeholder="enter your email"
            autoFocus
            aria-invalid={!!errors.email}
            {...register("email")}
          />
          <FieldError errors={[errors.email]} />
        </Field>
        <Field data-invalid={!!errors.password}>
          <FieldLabel htmlFor="password">password</FieldLabel>
          <Input
            id="password"
            type="password"
            placeholder="enter your password"
            aria-invalid={!!errors.password}
            {...register("password")}
          />
          <FieldError errors={[errors.password]} />
        </Field>
        <FieldError errors={[errors.root]} />
        <Button type="submit" size="lg" className="w-full" disabled={isPending}>
          {isPending ? "signing in..." : "sign in"}
        </Button>
      </FieldGroup>
    </form>
  );
};
