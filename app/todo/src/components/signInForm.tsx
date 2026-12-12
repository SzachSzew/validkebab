'use client'

import styles from "./signInForm.module.css";
import { api } from "@/lib/api";

export default function RegisterForm() {
    const mutation = api.useMutation('post', '/auth/register');

    const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();

        const formData = new FormData(e.currentTarget);
        mutation.mutate({
            body: {
                name: String(formData.get("name")),
                email: String(formData.get("email")),
                password: String(formData.get("password")),
                repeat_password: String(formData.get("repeat_password")),
            },
        });
    };
    if (mutation.isSuccess) {
        return <div>Account created!</div>;
    }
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

                    {mutation.isError && <div>{mutation.error.error}</div>}

                    <button type="submit" className={styles.submitButton} disabled={mutation.isPending}>
                        {mutation.isPending ? "Registering..." : "Submit"}
                    </button>
                </form>
            </section>
        );
    }

