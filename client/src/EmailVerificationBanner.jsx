import React, { useState } from "react";
import { Mail, AlertCircle } from "lucide-react";
import { api } from "./api.js";

export function EmailVerificationBanner({ user, onVerified }) {
  const [resending, setResending] = useState(false);
  const [message, setMessage] = useState("");

  if (user.emailVerified) return null;

  async function resend() {
    setResending(true);
    setMessage("");
    try {
      const res = await api.resendVerification();
      setMessage(res.message || "Email sent!");
    } catch (err) {
      setMessage(err.message);
    } finally {
      setResending(false);
    }
  }

  return (
    <div className="verification-banner">
      <div className="verification-content">
        <AlertCircle size={20} />
        <div>
          <strong>Verifica tu email</strong>
          <p>Abre el enlace que te enviamos para confirmar tu cuenta.</p>
        </div>
        <button onClick={resend} disabled={resending} className="resend-btn">
          <Mail size={16} />
          {resending ? "Enviando..." : "Reenviar email"}
        </button>
      </div>
      {message && <div className="verification-message">{message}</div>}
    </div>
  );
}
