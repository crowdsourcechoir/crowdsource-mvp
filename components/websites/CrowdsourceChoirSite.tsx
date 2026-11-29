"use client";

import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { libraryPhoto } from "@/lib/pitches/photo-library";

const BOOK_HREF = "https://www.crowdsourcechoir.com/book";

const hero = libraryPhoto("wide-crowd");
const proof = libraryPhoto("balcony");
const processPhoto = libraryPhoto("conductor");
const fitPhoto = libraryPhoto("arms-wide");
const closePhoto = libraryPhoto("anthem");

const fadeUp = {
  hidden: { opacity: 0, y: 28 },
  show: { opacity: 1, y: 0 },
};

type CrowdsourceChoirSiteProps = {
  displayClassName: string;
  bodyClassName: string;
};

export default function CrowdsourceChoirSite({
  displayClassName,
  bodyClassName,
}: CrowdsourceChoirSiteProps) {
  const reduceMotion = useReducedMotion();
  const transition = reduceMotion
    ? { duration: 0 }
    : { duration: 0.7, ease: [0.22, 1, 0.36, 1] as const };

  return (
    <div className={`csc-www ${bodyClassName}`}>
      <a href="#main" className="csc-www-skip">
        Skip to content
      </a>

      <header className="csc-www-top">
        <Link href="/sites/crowdsourcechoir" className="csc-www-brand" aria-label="Crowdsource Choir home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/crowdsource-choir-logo.png" alt="" className="csc-www-brand-mark" />
          <span className={`csc-www-brand-word ${displayClassName}`}>Crowdsource Choir</span>
        </Link>
        <a href={BOOK_HREF} className="csc-www-nav-cta csc-www-nav-cta-mobile">
          Book
        </a>
        <nav className="csc-www-nav" aria-label="Primary">
          <a href="#anthem">Anthem</a>
          <a href="#scale">Scale</a>
          <a href="#process">Process</a>
          <a href={BOOK_HREF} className="csc-www-nav-cta">
            Book
          </a>
        </nav>
      </header>

      <main id="main">
        <section className="csc-www-hero" aria-label="Hero">
          <div className="csc-www-hero-media" aria-hidden>
            <Image
              src={hero.src}
              alt=""
              fill
              priority
              sizes="100vw"
              className="object-cover"
            />
            <div className="csc-www-hero-veil" />
          </div>
          <motion.div
            className="csc-www-hero-copy"
            initial={reduceMotion ? false : "hidden"}
            animate="show"
            variants={{
              hidden: {},
              show: { transition: { staggerChildren: reduceMotion ? 0 : 0.12 } },
            }}
          >
            <motion.p className={`csc-www-brand-hero ${displayClassName}`} variants={fadeUp} transition={transition}>
              Crowdsource Choir
            </motion.p>
            <motion.h1 className={displayClassName} variants={fadeUp} transition={transition}>
              Make the moment undeniable.
            </motion.h1>
            <motion.p className="csc-www-lede" variants={fadeUp} transition={transition}>
              Signature Anthem Experiences that turn conferences, stadiums, and gatherings into choirs.
            </motion.p>
            <motion.div className="csc-www-cta-row" variants={fadeUp} transition={transition}>
              <a href={BOOK_HREF} className="csc-www-btn">
                Plan an Anthem
              </a>
              <a href="#anthem" className="csc-www-btn-ghost">
                See the experience
              </a>
            </motion.div>
          </motion.div>
        </section>

        <section id="anthem" className="csc-www-section csc-www-split">
          <motion.div
            className="csc-www-copy"
            initial={reduceMotion ? false : "hidden"}
            whileInView="show"
            viewport={{ once: true, amount: 0.35 }}
            variants={fadeUp}
            transition={transition}
          >
            <p className="csc-www-eyebrow">Signature offering</p>
            <h2 className={displayClassName}>An original Anthem. Made with your people.</h2>
            <p>
              Crowdsource Choir designs premium, commissioned Anthem Experiences for buyers who need a
              room-changing moment—not another sit-and-listen entertainment slot.
            </p>
            <p>
              Your theme, mission, and crowd become an original song. Then the room performs it together.
              They don’t just hear the message. They sing it.
            </p>
          </motion.div>
          <motion.div
            className="csc-www-figure"
            initial={reduceMotion ? false : { opacity: 0, scale: 1.04 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={transition}
          >
            <Image
              src={processPhoto.src}
              alt={processPhoto.alt}
              fill
              sizes="(max-width: 900px) 100vw, 48vw"
              className="object-cover"
            />
          </motion.div>
        </section>

        <section id="scale" className="csc-www-section csc-www-proof">
          <div className="csc-www-proof-media" aria-hidden>
            <Image src={proof.src} alt="" fill sizes="100vw" className="object-cover" />
            <div className="csc-www-proof-veil" />
          </div>
          <motion.div
            className="csc-www-proof-copy"
            initial={reduceMotion ? false : "hidden"}
            whileInView="show"
            viewport={{ once: true, amount: 0.4 }}
            variants={fadeUp}
            transition={transition}
          >
            <p className="csc-www-eyebrow">Built for large rooms</p>
            <h2 className={displayClassName}>From hundreds to thousands.</h2>
            <p>
              Anthem is our primary cash engine for institutional and premium event partners—conferences,
              sports, fundraisers, and brand activations that need proof of scale and a moment people talk
              about after they leave.
            </p>
            <p className="csc-www-statline">
              Designed for large audiences. Proven in rooms of 2,000+.
            </p>
          </motion.div>
        </section>

        <section id="process" className="csc-www-section">
          <motion.div
            className="csc-www-section-head"
            initial={reduceMotion ? false : "hidden"}
            whileInView="show"
            viewport={{ once: true, amount: 0.5 }}
            variants={fadeUp}
            transition={transition}
          >
            <p className="csc-www-eyebrow">How an Anthem lands</p>
            <h2 className={displayClassName}>Before. During. After.</h2>
            <p>One complete engagement—not a one-night act.</p>
          </motion.div>
          <ol className="csc-www-steps">
            {[
              {
                label: "Before",
                text: "A branded Song Garden invites your people to contribute words, stories, and voice before they arrive.",
              },
              {
                label: "During",
                text: "We compose an original Anthem from those contributions and facilitate a live, high-energy collective performance.",
              },
              {
                label: "After",
                text: "The shared moment becomes media, memory, and optional recordings that extend the story beyond the room.",
              },
            ].map((step, index) => (
              <motion.li
                key={step.label}
                initial={reduceMotion ? false : "hidden"}
                whileInView="show"
                viewport={{ once: true, amount: 0.4 }}
                variants={fadeUp}
                transition={{ ...transition, delay: reduceMotion ? 0 : index * 0.08 }}
              >
                <span className={`csc-www-step-label ${displayClassName}`}>{step.label}</span>
                <p>{step.text}</p>
              </motion.li>
            ))}
          </ol>
        </section>

        <section className="csc-www-section csc-www-split csc-www-split-reverse">
          <motion.div
            className="csc-www-copy"
            initial={reduceMotion ? false : "hidden"}
            whileInView="show"
            viewport={{ once: true, amount: 0.35 }}
            variants={fadeUp}
            transition={transition}
          >
            <p className="csc-www-eyebrow">Where it fits</p>
            <h2 className={displayClassName}>For gatherings that need a signature moment.</h2>
            <ul className="csc-www-fit">
              <li>
                <strong>Conferences</strong>
                <span>Turn your theme into a shared experience sponsors and attendees remember.</span>
              </li>
              <li>
                <strong>Sports</strong>
                <span>Give fans an original ritual they help create and perform.</span>
              </li>
              <li>
                <strong>Fundraisers</strong>
                <span>Deepen belonging before the ask with a mission people can sing.</span>
              </li>
              <li>
                <strong>Brand activations</strong>
                <span>Move from spectacle to participation without losing production value.</span>
              </li>
            </ul>
          </motion.div>
          <motion.div
            className="csc-www-figure"
            initial={reduceMotion ? false : { opacity: 0, scale: 1.04 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={transition}
          >
            <Image
              src={fitPhoto.src}
              alt={fitPhoto.alt}
              fill
              sizes="(max-width: 900px) 100vw, 48vw"
              className="object-cover"
            />
          </motion.div>
        </section>

        <section className="csc-www-section csc-www-quotes">
          <motion.blockquote
            initial={reduceMotion ? false : "hidden"}
            whileInView="show"
            viewport={{ once: true, amount: 0.4 }}
            variants={fadeUp}
            transition={transition}
          >
            <p>
              “Joel transformed the voices and stories of our guests into a beautiful, one-of-a-kind anthem
              that captured the spirit of our gathering.”
            </p>
            <footer>Darren Kerbs, Director of Philanthropy, Islandwood</footer>
          </motion.blockquote>
          <motion.blockquote
            initial={reduceMotion ? false : "hidden"}
            whileInView="show"
            viewport={{ once: true, amount: 0.4 }}
            variants={fadeUp}
            transition={{ ...transition, delay: reduceMotion ? 0 : 0.1 }}
          >
            <p>
              “By the end, hundreds of us were singing, dancing, laughing, and making unforgettable memories.”
            </p>
            <footer>Organizer, global conference</footer>
          </motion.blockquote>
        </section>

        <section className="csc-www-close" aria-label="Book an Anthem">
          <div className="csc-www-close-media" aria-hidden>
            <Image src={closePhoto.src} alt="" fill sizes="100vw" className="object-cover" />
            <div className="csc-www-close-veil" />
          </div>
          <motion.div
            className="csc-www-close-copy"
            initial={reduceMotion ? false : "hidden"}
            whileInView="show"
            viewport={{ once: true, amount: 0.45 }}
            variants={fadeUp}
            transition={transition}
          >
            <p className={`csc-www-brand-hero ${displayClassName}`}>Crowdsource Choir</p>
            <h2 className={displayClassName}>What could we create together?</h2>
            <p>Tell us about your gathering. We’ll shape an Anthem Experience around your people and goals.</p>
            <a href={BOOK_HREF} className="csc-www-btn">
              Start the conversation
            </a>
          </motion.div>
        </section>
      </main>

      <footer className="csc-www-footer">
        <p className={displayClassName}>Crowdsource Choir</p>
        <p>Participatory entertainment. We turn audiences into choirs.</p>
        <p>
          <a href={BOOK_HREF}>Book</a>
          <span aria-hidden> · </span>
          <a href="mailto:sing@crowdsourcechoir.com">sing@crowdsourcechoir.com</a>
        </p>
      </footer>

      <style jsx global>{`
        .csc-www {
          --www-bg: #070708;
          --www-ink: #f4f1ea;
          --www-muted: rgba(244, 241, 234, 0.72);
          --www-accent: #cfff81;
          --www-line: rgba(244, 241, 234, 0.14);
          color: var(--www-ink);
          background: var(--www-bg);
          min-height: 100dvh;
        }

        .csc-www-skip {
          position: absolute;
          left: -999px;
          top: 0;
          z-index: 100;
          padding: 0.75rem 1rem;
          background: var(--www-accent);
          color: #000;
        }
        .csc-www-skip:focus {
          left: 1rem;
          top: 1rem;
        }

        .csc-www-top {
          position: absolute;
          inset: 0 0 auto;
          z-index: 20;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 1rem;
          padding: 1.1rem 1.25rem;
          pointer-events: none;
        }
        .csc-www-top > * {
          pointer-events: auto;
        }
        .csc-www-brand {
          display: inline-flex;
          align-items: center;
          gap: 0.7rem;
          color: var(--www-ink);
          text-decoration: none;
        }
        .csc-www-brand-word {
          display: none;
          font-size: clamp(1.15rem, 2.4vw, 1.55rem);
          letter-spacing: 0.02em;
          line-height: 1;
        }
        .csc-www-brand-mark {
          height: 2rem;
          width: auto;
        }
        .csc-www-nav {
          display: none;
          align-items: center;
          gap: 1.25rem;
          font-size: 0.92rem;
        }
        .csc-www-nav a {
          color: var(--www-ink);
          text-decoration: none;
          opacity: 0.86;
        }
        .csc-www-nav a:hover {
          opacity: 1;
          color: var(--www-accent);
        }
        .csc-www-nav-cta {
          border: 1px solid var(--www-accent);
          color: var(--www-accent) !important;
          opacity: 1 !important;
          padding: 0.45rem 0.9rem;
          text-decoration: none;
          font-size: 0.92rem;
        }
        .csc-www-nav-cta-mobile {
          margin-left: auto;
        }
        @media (min-width: 760px) {
          .csc-www-top {
            padding: 1.35rem 2rem;
          }
          .csc-www-brand-word {
            display: inline;
          }
          .csc-www-nav {
            display: flex;
          }
          .csc-www-nav-cta-mobile {
            display: none;
          }
        }

        .csc-www-hero {
          position: relative;
          min-height: 100dvh;
          display: flex;
          align-items: flex-end;
          overflow: hidden;
        }
        .csc-www-hero-media {
          position: absolute;
          inset: 0;
        }
        .csc-www-hero-veil {
          position: absolute;
          inset: 0;
          background:
            linear-gradient(180deg, rgba(7, 7, 8, 0.35) 0%, rgba(7, 7, 8, 0.18) 36%, rgba(7, 7, 8, 0.88) 100%),
            radial-gradient(ellipse at 20% 10%, rgba(207, 255, 129, 0.12), transparent 42%);
        }
        .csc-www-hero-copy {
          position: relative;
          z-index: 1;
          width: min(720px, 100%);
          padding: 7rem 1.25rem 3.5rem;
        }
        @media (min-width: 760px) {
          .csc-www-hero-copy {
            padding: 8rem 2rem 4.5rem;
          }
        }
        .csc-www-brand-hero {
          margin: 0 0 0.85rem;
          font-size: clamp(2.4rem, 8vw, 4.6rem);
          line-height: 0.92;
          letter-spacing: 0.01em;
        }
        .csc-www-hero h1 {
          margin: 0;
          font-size: clamp(2rem, 6.2vw, 3.6rem);
          line-height: 0.98;
          max-width: 14ch;
        }
        .csc-www-lede {
          margin: 1.15rem 0 0;
          max-width: 34ch;
          font-size: clamp(1.05rem, 2.2vw, 1.25rem);
          line-height: 1.45;
          color: var(--www-muted);
        }
        .csc-www-cta-row {
          display: flex;
          flex-wrap: wrap;
          gap: 0.75rem;
          margin-top: 1.75rem;
        }

        .csc-www-btn,
        .csc-www-btn-ghost {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-height: 2.85rem;
          padding: 0.7rem 1.2rem;
          text-decoration: none;
          font-size: 0.95rem;
          letter-spacing: 0.02em;
          transition: transform 160ms ease, background-color 160ms ease, color 160ms ease, border-color 160ms ease;
        }
        .csc-www-btn {
          background: var(--www-accent);
          color: #111;
        }
        .csc-www-btn:hover {
          transform: translateY(-1px);
          background: #e7ffb0;
        }
        .csc-www-btn-ghost {
          border: 1px solid rgba(244, 241, 234, 0.35);
          color: var(--www-ink);
          background: transparent;
        }
        .csc-www-btn-ghost:hover {
          border-color: var(--www-accent);
          color: var(--www-accent);
        }

        .csc-www-section {
          padding: 4.5rem 1.25rem;
        }
        @media (min-width: 760px) {
          .csc-www-section {
            padding: 6rem 2rem;
          }
        }
        .csc-www-eyebrow {
          margin: 0 0 0.85rem;
          font-size: 0.75rem;
          letter-spacing: 0.22em;
          text-transform: uppercase;
          color: var(--www-accent);
        }
        .csc-www-section h2,
        .csc-www-close h2 {
          margin: 0;
          font-size: clamp(2rem, 5vw, 3.3rem);
          line-height: 0.98;
          max-width: 18ch;
        }
        .csc-www-copy p,
        .csc-www-section-head p,
        .csc-www-proof-copy p,
        .csc-www-close-copy > p:not(.csc-www-brand-hero) {
          margin: 1rem 0 0;
          max-width: 52ch;
          color: var(--www-muted);
          font-size: 1.05rem;
          line-height: 1.55;
        }
        .csc-www-section-head {
          margin-bottom: 2.5rem;
          max-width: 48rem;
        }
        .csc-www-copy {
          width: 100%;
        }
        .csc-www-split .csc-www-copy h2 {
          max-width: 14ch;
        }
        .csc-www-split .csc-www-copy p {
          max-width: none;
        }

        .csc-www-split {
          display: grid;
          gap: 2rem;
          align-items: center;
        }
        @media (min-width: 900px) {
          .csc-www-split {
            grid-template-columns: minmax(18rem, 0.95fr) minmax(20rem, 1.05fr);
            gap: 2.5rem;
          }
          .csc-www-split-reverse {
            grid-template-columns: minmax(20rem, 1.05fr) minmax(18rem, 0.95fr);
          }
          .csc-www-split-reverse .csc-www-copy {
            order: 2;
          }
          .csc-www-split-reverse .csc-www-figure {
            order: 1;
          }
        }
        .csc-www-figure {
          position: relative;
          min-height: min(58vw, 420px);
          overflow: hidden;
        }
        @media (min-width: 900px) {
          .csc-www-figure {
            min-height: 520px;
          }
        }

        .csc-www-proof {
          position: relative;
          min-height: min(80vh, 640px);
          display: flex;
          align-items: flex-end;
          overflow: hidden;
          padding-top: 6rem;
          padding-bottom: 4rem;
        }
        .csc-www-proof-media {
          position: absolute;
          inset: 0;
        }
        .csc-www-proof-veil {
          position: absolute;
          inset: 0;
          background:
            linear-gradient(90deg, rgba(7, 7, 8, 0.88) 0%, rgba(7, 7, 8, 0.55) 48%, rgba(7, 7, 8, 0.35) 100%),
            linear-gradient(180deg, rgba(7, 7, 8, 0.35), rgba(7, 7, 8, 0.94));
        }
        .csc-www-proof-copy {
          position: relative;
          z-index: 1;
          max-width: 40rem;
        }
        .csc-www-proof-copy p {
          color: rgba(244, 241, 234, 0.88);
        }
        .csc-www-statline {
          color: var(--www-ink) !important;
          font-size: 1.15rem !important;
        }

        .csc-www-steps {
          list-style: none;
          margin: 0;
          padding: 0;
          display: grid;
          gap: 0;
          border-top: 1px solid var(--www-line);
          max-width: 52rem;
        }
        .csc-www-steps li {
          display: grid;
          gap: 0.75rem;
          padding: 1.5rem 0;
          border-bottom: 1px solid var(--www-line);
        }
        @media (min-width: 760px) {
          .csc-www-steps li {
            grid-template-columns: 9rem minmax(0, 1fr);
            gap: 2.5rem;
            align-items: baseline;
          }
        }
        .csc-www-step-label {
          font-size: 1.7rem;
          line-height: 1;
        }
        .csc-www-steps p {
          margin: 0;
          max-width: 48ch;
          color: var(--www-muted);
          line-height: 1.55;
        }

        .csc-www-fit {
          list-style: none;
          margin: 1.75rem 0 0;
          padding: 0;
          border-top: 1px solid var(--www-line);
        }
        .csc-www-fit li {
          display: grid;
          gap: 0.35rem;
          padding: 1.1rem 0;
          border-bottom: 1px solid var(--www-line);
        }
        .csc-www-fit strong {
          font-weight: 600;
          color: var(--www-ink);
        }
        .csc-www-fit span {
          color: var(--www-muted);
          line-height: 1.45;
        }

        .csc-www-quotes {
          display: grid;
          gap: 2.5rem;
          border-top: 1px solid var(--www-line);
          border-bottom: 1px solid var(--www-line);
        }
        @media (min-width: 860px) {
          .csc-www-quotes {
            grid-template-columns: 1fr 1fr;
            gap: 3rem;
          }
        }
        .csc-www-quotes blockquote {
          margin: 0;
        }
        .csc-www-quotes p {
          margin: 0;
          font-size: clamp(1.2rem, 2.4vw, 1.55rem);
          line-height: 1.35;
          max-width: 28ch;
        }
        .csc-www-quotes footer {
          margin-top: 1rem;
          color: var(--www-muted);
          font-size: 0.92rem;
        }

        .csc-www-close {
          position: relative;
          min-height: min(88vh, 720px);
          display: flex;
          align-items: flex-end;
          overflow: hidden;
        }
        .csc-www-close-media {
          position: absolute;
          inset: 0;
        }
        .csc-www-close-veil {
          position: absolute;
          inset: 0;
          background:
            linear-gradient(180deg, rgba(7, 7, 8, 0.25) 0%, rgba(7, 7, 8, 0.9) 100%),
            radial-gradient(ellipse at 80% 20%, rgba(207, 255, 129, 0.1), transparent 40%);
        }
        .csc-www-close-copy {
          position: relative;
          z-index: 1;
          padding: 5rem 1.25rem 3.5rem;
          max-width: 40rem;
        }
        @media (min-width: 760px) {
          .csc-www-close-copy {
            padding: 6rem 2rem 4.5rem;
          }
        }
        .csc-www-close .csc-www-btn {
          margin-top: 1.75rem;
        }

        .csc-www-footer {
          padding: 2.5rem 1.25rem 3rem;
          border-top: 1px solid var(--www-line);
        }
        @media (min-width: 760px) {
          .csc-www-footer {
            padding: 3rem 2rem;
          }
        }
        .csc-www-footer p:first-child {
          margin: 0;
          font-size: 1.6rem;
        }
        .csc-www-footer p {
          margin: 0.55rem 0 0;
          color: var(--www-muted);
          font-size: 0.95rem;
        }
        .csc-www-footer a {
          color: var(--www-accent);
          text-decoration: none;
        }
        .csc-www-footer a:hover {
          text-decoration: underline;
        }
      `}</style>
    </div>
  );
}
