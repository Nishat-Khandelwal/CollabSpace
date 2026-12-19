import React, { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import axios from "axios";
import {
  ArrowRight,
  PenTool,
  Moon,
  Sun,
  Sparkles,
  MousePointer2,
  ShieldCheck,
} from "lucide-react";
import { API_BASE } from "./socket";
import { useStudioTheme, getInitials } from "./lib/theme";

export default function Auth() {
  const navigate = useNavigate();
  const location = useLocation();
  const { isDark, toggleTheme } = useStudioTheme();

  const [username, setUsername] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const trimmedName = username.trim();
  const previewName = trimmedName || "You";
  const previewInitials = getInitials(trimmedName);

  const handleLogin = async (e) => {
    e.preventDefault();
    if (trimmedName.length < 2) {
      setError("Enter at least 2 characters to enter the workspace.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const res = await axios.post(`${API_BASE}/login`, {
        username: trimmedName,
      });

      if (res.data.token) {
        localStorage.setItem("collab_token", res.data.token);
        localStorage.setItem("collab_username", res.data.username);

        const searchParams = new URLSearchParams(location.search);
        const redirectUrl = searchParams.get("redirect");

        if (redirectUrl) {
          navigate(redirectUrl);
        } else {
          navigate("/dashboard");
        }
      }
    } catch (err) {
      console.error("Login failed:", err);
      setError(
        err.response?.data?.message || "Failed to login. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const applyQuickHandle = (handle) => {
    setUsername(handle);
    if (error) setError("");
  };

  return (
    <div className="relative min-h-screen w-full canvas-dot-grid bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface flex flex-col justify-between overflow-x-hidden">
      {/* Top Minimal Studio Bar */}
      <header className="relative z-20 flex items-center justify-between px-6 py-5 max-w-6xl w-full mx-auto">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded bg-light-primary dark:bg-dark-primary flex items-center justify-center text-light-on-primary dark:text-dark-on-primary shadow-sm">
            <PenTool size={16} aria-hidden="true" />
          </div>
          <span className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
            CollabSpace
          </span>
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle studio theme"
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors duration-state-change shadow-sm"
        >
          {isDark ? <Sun size={15} aria-hidden="true" /> : <Moon size={15} aria-hidden="true" />}
          <span className="font-label text-label-md">
            {isDark ? "Light Studio" : "Dark Studio"}
          </span>
        </button>
      </header>

      {/* Main Split Architectural Entry */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-6 py-8">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          {/* Left Column: Live Interactive Studio Preview */}
          <section aria-label="Workspace preview" className="lg:col-span-7 flex flex-col gap-6">
            <div className="flex flex-col gap-3 max-w-lg">
              <div className="inline-flex items-center gap-2 self-start px-3 py-1 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant shadow-sm">
                <span
                  className="w-2 h-2 rounded-full bg-light-secondary dark:bg-dark-secondary"
                  aria-hidden="true"
                />
                <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Real-time UML &amp; AI Canvas
                </span>
              </div>
              <h1 className="font-display text-display-lg-mobile sm:text-display-lg text-light-on-surface dark:text-dark-on-surface text-balance">
                Sketch systems together, from raw ideas to UML.
              </h1>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                Jump straight into a shared architectural board with live cursors, structured diagramming, and an AI canvas copilot.
              </p>
            </div>

            {/* Miniature Spatial Canvas Preview */}
            <div className="relative p-6 rounded-lg bg-light-surface-container-lowest/90 dark:bg-dark-surface-container-low/90 border border-light-outline-variant dark:border-dark-outline-variant shadow-md overflow-hidden">
              <div className="flex items-center justify-between gap-4 mb-5 pb-3 border-b border-light-outline-variant dark:border-dark-outline-variant">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary">
                    room/8f4a-91c2
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    · 3 active
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div
                    role="img"
                    aria-label="Maya Lin"
                    className="relative inline-flex items-center justify-center w-7 h-7 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary"
                  >
                    <span className="font-label text-label-sm">ML</span>
                  </div>
                  <div
                    role="img"
                    aria-label="Devon Brooks"
                    className="relative inline-flex items-center justify-center w-7 h-7 rounded-full bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary"
                  >
                    <span className="font-label text-label-sm">DB</span>
                  </div>
                  <div
                    role="img"
                    aria-label="Your badge"
                    className="relative inline-flex items-center justify-center w-7 h-7 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-primary dark:border-dark-primary"
                  >
                    <span className="font-label text-label-sm">{previewInitials}</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                {/* Mini UML Node */}
                <div className="rounded bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-3">
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-light-outline-variant dark:border-dark-outline-variant">
                    <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary">
                      &lt;&lt;session&gt;&gt;
                    </span>
                    <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      GuestUser
                    </span>
                  </div>
                  <div className="flex flex-col gap-1 font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    <span className="truncate">+ handle: "{previewName}"</span>
                    <span>+ mode: "collaborate"</span>
                  </div>
                </div>

                {/* Live Cursor + AI Hint */}
                <div className="flex flex-col gap-3">
                  <div className="inline-flex items-center gap-1.5 self-start">
                    <MousePointer2
                      size={16}
                      className="text-light-primary dark:text-dark-primary fill-current"
                      aria-hidden="true"
                    />
                    <span className="px-2.5 py-0.5 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-primary dark:border-dark-primary text-light-primary dark:text-dark-primary font-label text-label-sm shadow-sm max-w-[160px] truncate">
                      {previewName}
                    </span>
                  </div>
                  <div className="p-3 rounded bg-light-secondary/10 dark:bg-dark-secondary/15 border border-light-secondary/30 dark:border-dark-secondary/30 flex items-start gap-2">
                    <Sparkles
                      size={15}
                      className="text-light-secondary dark:text-dark-secondary mt-0.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                      AI Copilot ready to scaffold diagrams from plain text.
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Right Column: Guest Entry Card */}
          <section aria-label="Join workspace" className="lg:col-span-5">
            <article className="w-full p-7 sm:p-8 rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant shadow-xl flex flex-col gap-6">
              <header className="flex flex-col gap-1.5">
                <h2 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
                  Join Workspace
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Enter a display name so teammates see your cursor and edits.
                </p>
              </header>

              <form onSubmit={handleLogin} className="flex flex-col gap-5" noValidate>
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Display Name
                  </span>
                  <input
                    type="text"
                    placeholder="e.g. Maya Lin"
                    value={username}
                    autoFocus
                    aria-invalid={error ? "true" : undefined}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      if (error && e.target.value.trim().length >= 2) setError("");
                    }}
                    className="w-full px-3.5 py-2.5 rounded bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/70 dark:placeholder:text-dark-on-surface-variant/60 font-body text-body-md focus:bg-light-surface-container-lowest dark:focus:bg-dark-surface-container-high focus:border-light-primary dark:focus:border-dark-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors duration-state-change"
                  />
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Visible to everyone in your active board room
                  </span>
                  {error && (
                    <span role="alert" className="font-body text-body-sm text-light-error dark:text-dark-error font-semibold">
                      {error}
                    </span>
                  )}
                </label>

                {/* Quick Handle Suggestions */}
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Quick fill:
                  </span>
                  {["Alex Kim", "Sam Rivera"].map((handle) => (
                    <button
                      key={handle}
                      type="button"
                      onClick={() => applyQuickHandle(handle)}
                      className="px-2.5 py-1 rounded bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface dark:text-dark-on-surface hover:border-light-primary dark:hover:border-dark-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors duration-state-change"
                    >
                      {handle}
                    </button>
                  ))}
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container dark:hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 transition-colors duration-state-change shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? (
                    <span className="w-5 h-5 border-2 border-current/30 border-t-current rounded-full animate-spin" />
                  ) : (
                    <>
                      <span className="font-label text-label-lg">Enter Workspace</span>
                      <ArrowRight size={18} aria-hidden="true" />
                    </>
                  )}
                </button>
              </form>

              <footer className="pt-4 border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center gap-2 text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <ShieldCheck
                  size={16}
                  className="text-light-secondary dark:text-dark-secondary shrink-0"
                  aria-hidden="true"
                />
                <p className="font-body text-body-sm text-balance">
                  Guest session · Saved locally in your browser.
                </p>
              </footer>
            </article>
          </section>
        </div>
      </main>

      {/* Bottom Minimal Footer */}
      <footer className="relative z-10 px-6 py-4 max-w-6xl w-full mx-auto flex items-center justify-between text-light-on-surface-variant dark:text-dark-on-surface-variant">
        <span className="font-body text-body-sm">CollabSpace Studio</span>
        <span className="font-mono text-mono-sm">v2.0 · Architectural</span>
      </footer>
    </div>
  );
}
