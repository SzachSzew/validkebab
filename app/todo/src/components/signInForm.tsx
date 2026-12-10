'use client'

import { useMutation } from "@tanstack/react-query";
import styles from "./signInForm.module.css";

interface RegisterPayload {
    name: string;
    email: string;
    password: string;
    repeat_password: string;
}

async function registerUser(payload: RegisterPayload) {
    // Replace with your backend URL if it runs on a different port (e.g. http://localhost:3000/auth/register)
    const res = await fetch("/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
    });

    const data = await res.json();

    if (!res.ok) {
        // Throws your Hono error message ("Passwords do not match", "Email already exists", etc.)
        throw new Error(data.error || "Registration failed");
    }

    return data;
}

export default function RegisterForm() {
    const mutation = useMutation({
        mutationFn: registerUser,
    });

    const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();

        const formData = new FormData(e.currentTarget);
        mutation.mutate({
            name: String(formData.get("name")),
            email: String(formData.get("email")),
            password: String(formData.get("password")),
            repeat_password: String(formData.get("repeat_password")),
        });
    };

    return (
        <section className={styles.main}>
            <form className={styles.form} onSubmit={handleSubmit}>
                <div>
                    <label className={styles.label}>Name</label>
                    <input className={styles.input} name="name" type="text" placeholder="Name" required />

                    <label className={styles.label}>Email</label>
                    <input className={styles.input} name="email" type="email" placeholder="Email" required />

                    <label className={styles.label}>Password</label>
                    <input className={styles.input} name="password" type="password" placeholder="Password" required />

                    <label className={styles.label}>Repeat Password</label>
                    <input className={styles.input} name="repeat_password" type="password" placeholder="Repeat Password" required />
                </div>

                {mutation.isError && <div>{mutation.error.message}</div>}
                {mutation.isSuccess && <div>Account created!</div>}

                <button type="submit" className={styles.submitButton} disabled={mutation.isPending}>
                    {mutation.isPending ? "Registering..." : "Submit"}
                </button>
            </form>
        </section>
    );
}