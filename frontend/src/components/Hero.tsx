"use client";

import { motion } from "framer-motion";

export function Hero() {
  return (
    <section className="hero-sky relative min-h-[100svh] overflow-hidden">
      <div className="pointer-events-none absolute inset-0">
        <motion.div
          className="absolute -right-20 top-24 h-72 w-72 rounded-full bg-amber/20 blur-3xl"
          animate={{ opacity: [0.35, 0.7, 0.35], scale: [1, 1.08, 1] }}
          transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.div
          className="absolute bottom-10 left-10 h-56 w-56 rounded-full bg-sky/25 blur-3xl"
          animate={{ x: [0, 30, 0], opacity: [0.3, 0.55, 0.3] }}
          transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
        />
      </div>

      <div className="section-pad relative z-10 flex min-h-[100svh] flex-col justify-end pb-16 pt-28 md:pb-24">
        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7 }}
          className="font-[family-name:var(--font-display)] text-[clamp(3.2rem,12vw,8.5rem)] font-extrabold leading-[0.9] tracking-tight text-paper"
        >
          CausalSolar
        </motion.p>

        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.15 }}
          className="mt-8 max-w-2xl text-lg text-mist md:text-xl"
        >
          What is the causal effect of advanced weather information on solar forecasting
          error — and when does that intervention actually help?
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.3 }}
          className="mt-10 flex flex-wrap items-center gap-4"
        >
          <a
            href="#hte"
            className="bg-amber px-6 py-3 font-medium text-ink transition hover:bg-amber-deep"
          >
            Open live results
          </a>
          <a href="#setup" className="border border-mist/40 px-6 py-3 text-paper transition hover:border-amber">
            Causal setup
          </a>
        </motion.div>

        <div className="horizon-line mt-16 h-px w-full max-w-4xl" />
      </div>
    </section>
  );
}
