import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import api from "../api";
import { useAuth } from "../context/AuthContext";

export default function Auth({ mode }) {
  const isLogin = mode === "login";
  const { user, saveSession } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const { data } = await api.post(
        isLogin ? "/auth/login" : "/auth/register",
        form,
      );
      saveSession(data);
      navigate("/");
    } catch (err) {
      setError(err.response?.data?.message || "Could not connect to the server");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="auth">
      <div className="scene" aria-hidden="true">
        <i className="sheet s1" />
        <i className="sheet s2" />
        <i className="sheet s3" />
        <i className="sheet s4" />
      </div>

      <form className="auth-card" onSubmit={submit} key={mode}>
        <h1>
          <span className="logo" aria-hidden="true" />
          Mini Cloud
        </h1>
        <p className="muted">
          {isLogin
            ? "Log in to view your files"
            : "Create a free account with 10 MB of storage"}
        </p>

        {!isLogin && (
          <input
            className="field"
            placeholder="Name"
            aria-label="Name"
            autoComplete="name"
            value={form.name}
            onChange={set("name")}
            required
          />
        )}
        <input
          className="field"
          type="email"
          placeholder="Email"
          aria-label="Email"
          autoComplete="email"
          value={form.email}
          onChange={set("email")}
          required
        />
        <div className="password">
          <input
            className="field"
            type={show ? "text" : "password"}
            placeholder="Password"
            aria-label="Password"
            autoComplete={isLogin ? "current-password" : "new-password"}
            minLength={6}
            value={form.password}
            onChange={set("password")}
            required
          />
          <button type="button" className="peek" onClick={() => setShow(!show)}>
            {show ? "Hide" : "Show"}
          </button>
        </div>

        {error && (
          <div className="alert error" role="alert">
            {error}
          </div>
        )}
        <button className="btn primary" disabled={busy}>
          {busy ? "Please wait..." : isLogin ? "Login" : "Create account"}
        </button>

        <p className="muted small">
          {isLogin ? (
            <>
              New user? <Link to="/register">Register</Link>
            </>
          ) : (
            <>
              Already have an account? <Link to="/login">Log in</Link>
            </>
          )}
        </p>
      </form>
    </main>
  );
}
