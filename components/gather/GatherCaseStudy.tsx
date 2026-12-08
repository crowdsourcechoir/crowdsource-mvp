"use client";

import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
  GATHER_COPY,
  GATHER_CTA_MAILTO,
  GATHER_PHOTO_CREDIT,
  GATHER_PHOTOS,
  GATHER_VIDEO_URL,
} from "@/lib/gather/content";

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0 },
};

type GatherCaseStudyProps = {
  displayClassName: string;
  bodyClassName: string;
};

function PhotoBlock({
  slot,
  className = "",
  priority = false,
  inset = false,
}: {
  slot: (typeof GATHER_PHOTOS)[keyof typeof GATHER_PHOTOS];
  className?: string;
  priority?: boolean;
  /** Framed inset — better for softer/lower-res frames that should not stretch full-bleed. */
  inset?: boolean;
}) {
  if (inset) {
    return (
      <figure className={`gather-photo-inset ${className}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={slot.photo.src}
          alt={slot.photo.alt}
          className="gather-photo-inset-img"
        />
      </figure>
    );
  }
  return (
    <figure className={`gather-photo ${className}`}>
      <Image
        src={slot.photo.src}
        alt={slot.photo.alt}
        fill
        priority={priority}
        sizes="100vw"
        className="object-cover"
        style={slot.objectPosition ? { objectPosition: slot.objectPosition } : undefined}
      />
    </figure>
  );
}

export default function GatherCaseStudy({ displayClassName, bodyClassName }: GatherCaseStudyProps) {
  const reduceMotion = useReducedMotion();
  const transition = reduceMotion
    ? { duration: 0 }
    : { duration: 0.65, ease: [0.22, 1, 0.36, 1] as const };

  return (
    <div className={`gather-page ${bodyClassName}`}>
      <a href="#main" className="gather-skip">
        Skip to content
      </a>

      <header className="gather-top">
        <Link href="/" className="gather-brand" aria-label="Crowdsource Choir home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/crowdsource-choir-logo.png" alt="" className="gather-brand-mark" />
          <span className={`gather-brand-word ${displayClassName}`}>Crowdsource Choir</span>
        </Link>
        <a href={GATHER_CTA_MAILTO} className="gather-nav-cta">
          Book
        </a>
      </header>

      <main id="main">
        <section className="gather-hero" aria-label="Hero">
          <div className="gather-hero-media" aria-hidden>
            <Image
              src={GATHER_PHOTOS.heroBackdrop.photo.src}
              alt=""
              fill
              priority
              sizes="100vw"
              className="object-cover"
              style={{ objectPosition: GATHER_PHOTOS.heroBackdrop.objectPosition }}
            />
            <div className="gather-hero-veil" />
          </div>
          <motion.div
            className="gather-hero-copy"
            initial={reduceMotion ? false : "hidden"}
            animate="show"
            variants={{
              hidden: {},
              show: { transition: { staggerChildren: reduceMotion ? 0 : 0.1 } },
            }}
          >
            <motion.p className="gather-eyebrow" variants={fadeUp} transition={transition}>
              Case study
            </motion.p>
            <motion.h1 className={displayClassName} variants={fadeUp} transition={transition}>
              {GATHER_COPY.headline}
            </motion.h1>
            <motion.p className={`gather-subhead ${displayClassName}`} variants={fadeUp} transition={transition}>
              {GATHER_COPY.subhead}
            </motion.p>
            {GATHER_COPY.intro.map((paragraph) => (
              <motion.p key={paragraph.slice(0, 24)} className="gather-lede" variants={fadeUp} transition={transition}>
                {paragraph}
              </motion.p>
            ))}
            <motion.div className="gather-cta-row" variants={fadeUp} transition={transition}>
              <a
                href={GATHER_VIDEO_URL}
                className="gather-btn"
                target="_blank"
                rel="noreferrer"
              >
                {GATHER_COPY.watchLabel}
              </a>
            </motion.div>
          </motion.div>
        </section>

        <section className="gather-section gather-room" aria-label="The room at Gather">
          <PhotoBlock slot={GATHER_PHOTOS.room} inset priority />
        </section>

        <section className="gather-section gather-split" aria-labelledby="community-heading">
          <motion.div
            className="gather-copy"
            initial={reduceMotion ? false : "hidden"}
            whileInView="show"
            viewport={{ once: true, amount: 0.35 }}
            variants={fadeUp}
            transition={transition}
          >
            <h2 id="community-heading" className={displayClassName}>
              {GATHER_COPY.communityHeading}
            </h2>
            {GATHER_COPY.community.map((paragraph) => (
              <p key={paragraph.slice(0, 24)}>{paragraph}</p>
            ))}
          </motion.div>
          <PhotoBlock slot={GATHER_PHOTOS.leaders} className="gather-photo-tall" />
        </section>

        <section className="gather-section" aria-labelledby="journey-heading">
          <motion.div
            className="gather-copy gather-copy-wide"
            initial={reduceMotion ? false : "hidden"}
            whileInView="show"
            viewport={{ once: true, amount: 0.4 }}
            variants={fadeUp}
            transition={transition}
          >
            <h2 id="journey-heading" className={displayClassName}>
              {GATHER_COPY.journeyHeading}
            </h2>
            {GATHER_COPY.journey.map((paragraph) => (
              <p key={paragraph.slice(0, 28)}>{paragraph}</p>
            ))}
          </motion.div>
          <PhotoBlock slot={GATHER_PHOTOS.screens} className="gather-photo-wide mt-10" />
        </section>

        <section className="gather-section gather-split gather-split-reverse" aria-labelledby="choir-heading">
          <motion.div
            className="gather-copy"
            initial={reduceMotion ? false : "hidden"}
            whileInView="show"
            viewport={{ once: true, amount: 0.35 }}
            variants={fadeUp}
            transition={transition}
          >
            <h2 id="choir-heading" className={displayClassName}>
              {GATHER_COPY.choirHeading}
            </h2>
            {GATHER_COPY.choir.map((paragraph) => (
              <p key={paragraph.slice(0, 24)}>{paragraph}</p>
            ))}
          </motion.div>
          <PhotoBlock slot={GATHER_PHOTOS.finale} className="gather-photo-tall" />
        </section>

        <section className="gather-close" aria-labelledby="close-heading">
          <div className="gather-close-media" aria-hidden>
            <Image
              src={GATHER_PHOTOS.close.photo.src}
              alt=""
              fill
              sizes="100vw"
              className="object-cover"
              style={{ objectPosition: GATHER_PHOTOS.close.objectPosition }}
            />
            <div className="gather-close-veil" />
          </div>
          <motion.div
            className="gather-close-copy"
            initial={reduceMotion ? false : "hidden"}
            whileInView="show"
            viewport={{ once: true, amount: 0.4 }}
            variants={fadeUp}
            transition={transition}
          >
            <h2 id="close-heading" className={displayClassName}>
              {GATHER_COPY.closeHeading}
            </h2>
            {GATHER_COPY.close.map((paragraph) => (
              <p key={paragraph.slice(0, 24)}>{paragraph}</p>
            ))}
            <a href={GATHER_CTA_MAILTO} className="gather-btn">
              {GATHER_COPY.ctaLabel}
            </a>
          </motion.div>
        </section>
      </main>

      <footer className="gather-footer">
        <p className={displayClassName}>Crowdsource Choir</p>
        <p>
          <a href={GATHER_VIDEO_URL} target="_blank" rel="noreferrer">
            Watch a moment from Gather
          </a>
          <span aria-hidden> · </span>
          <a href={GATHER_CTA_MAILTO}>joel@crowdsourcechoir.com</a>
        </p>
        <p className="gather-credit">Photography: {GATHER_PHOTO_CREDIT}</p>
      </footer>

      <style jsx global>{`
        .gather-page {
          --g-bg: #070708;
          --g-ink: #f6f4ef;
          --g-muted: rgba(246, 244, 239, 0.74);
          --g-accent: #cfff81;
          --g-line: rgba(246, 244, 239, 0.14);
          color: var(--g-ink);
          background: var(--g-bg);
          min-height: 100dvh;
        }

        .gather-skip {
          position: absolute;
          left: -999px;
          top: 0;
          z-index: 100;
          padding: 0.75rem 1rem;
          background: var(--g-accent);
          color: #111;
        }
        .gather-skip:focus {
          left: 1rem;
          top: 1rem;
        }

        .gather-top {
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
        .gather-top > * {
          pointer-events: auto;
        }
        .gather-brand {
          display: inline-flex;
          align-items: center;
          gap: 0.7rem;
          color: var(--g-ink);
          text-decoration: none;
        }
        .gather-brand-mark {
          height: 2rem;
          width: auto;
        }
        .gather-brand-word {
          display: none;
          font-size: clamp(1.1rem, 2.2vw, 1.45rem);
          letter-spacing: 0.02em;
          line-height: 1;
        }
        .gather-nav-cta {
          border: 1px solid var(--g-accent);
          color: var(--g-accent);
          text-decoration: none;
          padding: 0.45rem 0.9rem;
          font-size: 0.92rem;
        }
        @media (min-width: 760px) {
          .gather-top {
            padding: 1.35rem 2rem;
          }
          .gather-brand-word {
            display: inline;
          }
        }

        .gather-hero {
          position: relative;
          min-height: 100dvh;
          display: flex;
          align-items: flex-end;
          overflow: hidden;
        }
        .gather-hero-media {
          position: absolute;
          inset: 0;
        }
        .gather-hero-veil {
          position: absolute;
          inset: 0;
          background:
            linear-gradient(180deg, rgba(7, 7, 8, 0.45) 0%, rgba(7, 7, 8, 0.2) 34%, rgba(7, 7, 8, 0.9) 100%),
            radial-gradient(ellipse at 18% 12%, rgba(207, 255, 129, 0.1), transparent 40%);
        }
        .gather-hero-copy {
          position: relative;
          z-index: 1;
          width: min(740px, 100%);
          padding: 7rem 1.25rem 3.25rem;
        }
        @media (min-width: 760px) {
          .gather-hero-copy {
            padding: 8rem 2rem 4.25rem;
          }
        }
        .gather-eyebrow {
          margin: 0 0 0.85rem;
          font-size: 0.75rem;
          letter-spacing: 0.22em;
          text-transform: uppercase;
          color: var(--g-accent);
        }
        .gather-hero h1 {
          margin: 0;
          font-size: clamp(2.35rem, 7vw, 4.4rem);
          line-height: 0.95;
          max-width: 14ch;
        }
        .gather-subhead {
          margin: 0.85rem 0 0;
          font-size: clamp(1.25rem, 3vw, 1.9rem);
          line-height: 1.05;
          color: rgba(246, 244, 239, 0.9);
        }
        .gather-lede {
          margin: 1rem 0 0;
          max-width: 42ch;
          font-size: clamp(1.02rem, 2vw, 1.15rem);
          line-height: 1.5;
          color: var(--g-muted);
        }
        .gather-cta-row {
          margin-top: 1.6rem;
        }

        .gather-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-height: 2.85rem;
          padding: 0.7rem 1.2rem;
          text-decoration: none;
          font-size: 0.95rem;
          letter-spacing: 0.02em;
          background: var(--g-accent);
          color: #111;
          transition: transform 160ms ease, background-color 160ms ease;
        }
        .gather-btn:hover {
          transform: translateY(-1px);
          background: #e7ffb0;
        }

        .gather-section {
          padding: 4.25rem 1.25rem;
        }
        @media (min-width: 760px) {
          .gather-section {
            padding: 5.75rem 2rem;
          }
        }
        .gather-section h2,
        .gather-close h2 {
          margin: 0;
          font-size: clamp(2rem, 5vw, 3.2rem);
          line-height: 0.98;
          max-width: 16ch;
        }
        .gather-copy p,
        .gather-close-copy > p {
          margin: 1rem 0 0;
          max-width: 48ch;
          color: var(--g-muted);
          font-size: 1.05rem;
          line-height: 1.55;
        }
        .gather-copy-wide {
          max-width: 46rem;
        }
        .gather-copy-wide p {
          max-width: 54ch;
        }

        .gather-split {
          display: grid;
          gap: 2rem;
          align-items: center;
        }
        @media (min-width: 900px) {
          .gather-split {
            grid-template-columns: minmax(18rem, 0.95fr) minmax(20rem, 1.05fr);
            gap: 2.5rem;
          }
          .gather-split-reverse {
            grid-template-columns: minmax(20rem, 1.05fr) minmax(18rem, 0.95fr);
          }
          .gather-split-reverse .gather-copy {
            order: 2;
          }
          .gather-split-reverse .gather-photo {
            order: 1;
          }
        }

        .gather-photo {
          position: relative;
          overflow: hidden;
          margin: 0;
          min-height: min(62vw, 420px);
          background: #111;
        }
        .gather-photo-tall {
          min-height: min(72vw, 520px);
        }
        .gather-photo-wide {
          width: 100%;
          min-height: min(52vw, 460px);
        }
        @media (min-width: 900px) {
          .gather-photo-tall {
            min-height: 560px;
          }
          .gather-photo-wide {
            min-height: 480px;
          }
        }

        .gather-room {
          padding-top: 0;
        }
        .gather-photo-inset {
          margin: 0 auto;
          max-width: 920px;
          padding: 0.65rem;
          background: rgba(246, 244, 239, 0.04);
          border: 1px solid rgba(246, 244, 239, 0.12);
        }
        .gather-photo-inset-img {
          display: block;
          width: 100%;
          height: auto;
          vertical-align: middle;
        }

        .gather-close {
          position: relative;
          min-height: min(88vh, 720px);
          display: flex;
          align-items: flex-end;
          overflow: hidden;
        }
        .gather-close-media {
          position: absolute;
          inset: 0;
        }
        .gather-close-veil {
          position: absolute;
          inset: 0;
          background:
            linear-gradient(180deg, rgba(7, 7, 8, 0.3) 0%, rgba(7, 7, 8, 0.92) 100%),
            radial-gradient(ellipse at 80% 18%, rgba(207, 255, 129, 0.1), transparent 40%);
        }
        .gather-close-copy {
          position: relative;
          z-index: 1;
          padding: 5rem 1.25rem 3.5rem;
          max-width: 40rem;
        }
        @media (min-width: 760px) {
          .gather-close-copy {
            padding: 6rem 2rem 4.5rem;
          }
        }
        .gather-close .gather-btn {
          margin-top: 1.75rem;
        }

        .gather-footer {
          padding: 2.5rem 1.25rem 3rem;
          border-top: 1px solid var(--g-line);
        }
        @media (min-width: 760px) {
          .gather-footer {
            padding: 3rem 2rem;
          }
        }
        .gather-footer p:first-child {
          margin: 0;
          font-size: 1.55rem;
        }
        .gather-footer p {
          margin: 0.55rem 0 0;
          color: var(--g-muted);
          font-size: 0.95rem;
        }
        .gather-footer a {
          color: var(--g-accent);
          text-decoration: none;
        }
        .gather-footer a:hover {
          text-decoration: underline;
        }
        .gather-credit {
          margin-top: 1.25rem !important;
          font-size: 0.85rem !important;
        }
      `}</style>
    </div>
  );
}
