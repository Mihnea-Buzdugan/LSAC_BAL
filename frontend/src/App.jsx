import { useEffect, useRef, useState } from "react";
import "./App.css"; // ← the Walk of Fame styles.css goes here (plus the ticket-field snippet)

/* ------------------------------------------------------------------
   Data
   ------------------------------------------------------------------ */

// Put your images in /public.
const HERO_IMAGE = "/header.jpeg";

// The ten participants who can receive votes.
// IDs must match PEOPLE in server/index.js.
// Put the photos in /public/people/<id>.jpeg.
// Keep them ordered in pairs: each film's two people next to each other.
const PEOPLE = [
  {
    id: "onisoru-darius",
    name: "Onișoru Darius",
    character: "Sebastian",
    film: "La La Land",
    image: "/people/onisoru-darius.jpeg",
    h: 1472,
    alt: "Onișoru Darius as Sebastian: a young man with shoulder-length brown hair and a jacket slung over his shoulder, on a pier at sunset beside a glowing street lamp.",
  },
  {
    id: "pascariu-maria-ruxandra",
    name: "Pascariu Maria Ruxandra",
    character: "Mia",
    film: "La La Land",
    image: "/people/pascariu-maria-ruxandra.jpeg",
    h: 1477,
    alt: "Pascariu Maria Ruxandra as Mia: a young woman in a yellow halter dress glancing over her shoulder on a pier lined with street lamps at dusk.",
  },
  {
    id: "paun-indru-alexandru",
    name: "Păun Indru Alexandru",
    character: "Danny",
    film: "Grease",
    image: "/people/paun-indru-alexandru.jpeg",
    h: 1474,
    alt: "Păun Indru Alexandru as Danny: a young man with curly dark hair in a leather jacket, lifting his sunglasses in a neon-lit diner.",
  },
  {
    id: "buzdea-ana",
    name: "Buzdea Ana",
    character: "Sandy",
    film: "Grease",
    image: "/people/buzdea-ana.jpeg",
    h: 1468,
    alt: "Buzdea Ana as Sandy: a young woman in black holding a red leather jacket on the checkerboard floor of a retro diner with a jukebox.",
  },
  {
    id: "maxim-radu-alexandru",
    name: "Maxim Radu Alexandru",
    character: "Brady",
    film: "Teen Beach Movie",
    image: "/people/maxim-radu-alexandru.jpeg",
    h: 1481,
    alt: "Maxim Radu Alexandru as Brady: a young man in a black leather jacket and red tee on a beach boardwalk at sunset, a woody wagon with surfboards behind him.",
  },
  {
    id: "rebenciuc-alexia",
    name: "Rebenciuc Alexia",
    character: "Mack",
    film: "Teen Beach Movie",
    image: "/people/rebenciuc-alexia.jpeg",
    h: 1450,
    alt: "Rebenciuc Alexia as Mack: a young woman with curly hair and a flower lei, sunglasses in her hair, on a beach at sunset.",
  },
  {
    id: "murariu-andrei",
    name: "Murariu Andrei",
    character: "Romeo",
    film: "Romeo & Julieta",
    image: "/people/murariu-andrei.jpeg",
    h: 1469,
    alt: "Murariu Andrei as Romeo: a young man in a cream knit sweater glancing aside in a candlelit ballroom with arches and chandeliers.",
  },
  {
    id: "ciobanica-elena",
    name: "Ciobănică Elena",
    character: "Julieta",
    film: "Romeo & Julieta",
    image: "/people/ciobanica-elena.jpeg",
    h: 1457,
    alt: "Ciobănică Elena as Julieta: a young woman in a gold satin dress with a rose sleeve, hand in her hair, in a candlelit ballroom.",
  },
  {
    id: "miron-rares-cristian",
    name: "Miron Rareș Cristian",
    character: "Blake",
    film: "Back to Black",
    image: "/people/miron-rares-cristian.jpeg",
    h: 1456,
    alt: "Miron Rareș Cristian as Blake: a young man in a black shirt on a rainy, lamplit cobblestone street at night.",
  },
  {
    id: "haisan-alexia",
    name: "Hăisan Alexia",
    character: "Amy",
    film: "Back to Black",
    image: "/people/haisan-alexia.jpeg",
    h: 1475,
    alt: "Hăisan Alexia as Amy: a young woman with wavy hair and red lipstick in a black velvet dress on a foggy, lamplit cobblestone street.",
  },
];

// Group the participants into couples by film.
const COUPLES = Object.values(
  PEOPLE.reduce((acc, p) => {
    (acc[p.film] ??= { film: p.film, members: [] }).members.push(p);
    return acc;
  }, {})
);

/* ------------------------------------------------------------------
   Backend + ticket helpers (unchanged)
   ------------------------------------------------------------------ */

const API_BASE_URL = (
  import.meta.env.VITE_API_URL ?? ""
).replace(/\/+$/, "");

const API_URL = `${API_BASE_URL}/api/votes`;

const STORAGE_KEY = "hollywood-poll-used-tickets";

// Normalize ticket numbers without converting them to numbers.
// This preserves leading zeros.
function normalizeTicket(ticketNumber) {
  return String(ticketNumber ?? "").trim();
}

// Read locally saved ticket numbers.
function getUsedTickets() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);

    if (!stored) return [];

    const parsed = JSON.parse(stored);

    if (!Array.isArray(parsed)) return [];

    return [
      ...new Set(
        parsed
          .filter((ticket) => typeof ticket === "string")
          .map(normalizeTicket)
          .filter(Boolean)
      ),
    ];
  } catch (error) {
    console.error("Could not read used tickets from localStorage:", error);
    return [];
  }
}

// Check whether a ticket has already voted on this browser.
function hasTicketVoted(ticketNumber) {
  const normalizedTicket = normalizeTicket(ticketNumber);

  if (!normalizedTicket) return false;

  return getUsedTickets().includes(normalizedTicket);
}

// Save a ticket locally after a successful vote.
// Returns true if the ticket was successfully saved and verified.
function saveUsedTicket(ticketNumber) {
  const normalizedTicket = normalizeTicket(ticketNumber);

  if (!normalizedTicket) return false;

  try {
    const tickets = getUsedTickets();

    if (!tickets.includes(normalizedTicket)) {
      tickets.push(normalizedTicket);
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(tickets));

    // Verify that the ticket was actually saved.
    const savedTickets = getUsedTickets();

    return savedTickets.includes(normalizedTicket);
  } catch (error) {
    console.error("Could not save used ticket to localStorage:", error);
    return false;
  }
}

/* ------------------------------------------------------------------
   Animation helpers
   ------------------------------------------------------------------ */
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const easeOut = (t) => 1 - Math.pow(1 - clamp(t), 3); // easeOutCubic

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ------------------------------------------------------------------
   Component
   ------------------------------------------------------------------ */
export default function App() {
  /* ---------- Design refs/state ---------- */
  const rootRef = useRef(null);
  const heroRef = useRef(null);
  const heroImgRef = useRef(null); // the .hero__card wrapper around the banner
  const heroTextRef = useRef(null);
  const heroCueRef = useRef(null);
  const [topbarOn, setTopbarOn] = useState(false);

  /* ---------- Voting state ---------- */
  // The ID of the selected participant (e.g. "onisoru-darius"), or null.
  const [selected, setSelected] = useState(null);
  const [ticketNumber, setTicketNumber] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [hint, setHint] = useState("");
  // Only used to colour the status line ("ok" / "error").
  const [hintKind, setHintKind] = useState("");

  // Remember successful votes during the current session too.
  // This works even if browser localStorage is unavailable.
  const [sessionUsedTickets, setSessionUsedTickets] = useState([]);

  const normalizedTicket = normalizeTicket(ticketNumber);

  // Local storage is a convenience check.
  // The backend still verifies every ticket before accepting a vote.
  const hasVoted =
    normalizedTicket.length > 0 &&
    (hasTicketVoted(normalizedTicket) ||
      sessionUsedTickets.includes(normalizedTicket));

  const selectedPerson = PEOPLE.find((p) => p.id === selected) ?? null;

  const showHint = (msg, kind = "") => {
    setHint(msg);
    setHintKind(kind);
  };

  /* "js" class on <html>, which the stylesheet uses for progressive enhancement.
     Also glide (instead of jump) when a nav link like "Vote" is clicked. */
  useEffect(() => {
    const html = document.documentElement;
    html.classList.add("js");
    if (!prefersReducedMotion()) html.style.scrollBehavior = "smooth";
    return () => {
      html.style.scrollBehavior = "";
    };
  }, []);

  /* ------------------------------------------------------------------
     Hero: the banner recedes and fades out, the text rises in.

     Why it is smooth now:
       - The mask lives on the <img>, the animation on its wrapper, so the
         feathered picture is rasterised once and only moved afterwards.
       - Motion starts on the very first pixel of scroll (no dead zone) and
         the text crossfades in while the banner is still half visible.
       - The easing toward the scroll position is time-based, so it feels
         the same on 60 Hz and 120 Hz screens.
       - Layout is measured only on load/resize, never during scroll.
       - The banner is decoded up front so the first scroll doesn't wait.
     ------------------------------------------------------------------ */
  useEffect(() => {
    const reduceMotion = prefersReducedMotion();
    const hero = heroRef.current;
    const card = heroImgRef.current;
    const heroText = heroTextRef.current;
    const heroCue = heroCueRef.current;
    if (!hero || !card || !heroText || !heroCue) return;

    const TAU = 70; // ms. Easing time constant; lower = snappier.
    const stage = card.parentElement;

    let heroTop = 0;
    let heroHeight = 0;
    let stageHeight = 0;
    let range = 0;
    let target = 0;
    let current = 0;
    let last = 0;
    let frame = 0;
    let running = false;
    let topbarState = null;
    let cardHidden = null;

    // The sticky stage is 100svh tall. Measuring it (instead of window.innerHeight)
    // keeps the animation from jumping when the phone's address bar shows or hides.
    const measure = () => {
      heroTop = hero.getBoundingClientRect().top + window.scrollY;
      heroHeight = hero.offsetHeight;
      stageHeight = stage.offsetHeight || window.innerHeight;
      range = heroHeight - stageHeight;
    };

    const progress = () =>
      range > 0 ? clamp((window.scrollY - heroTop) / range) : 1;

    const apply = (p) => {
      const recede = easeOut(p / 0.6);
      const fade = clamp(p / 0.5);
      const rise = easeOut((p - 0.3) / 0.45);

      card.style.transform = `translate3d(0, ${(-3 * recede).toFixed(3)}vh, 0) scale(${(1 - 0.1 * recede).toFixed(4)})`;
      card.style.opacity = (1 - fade).toFixed(3);

      const hidden = fade >= 0.999;
      if (hidden !== cardHidden) {
        cardHidden = hidden;
        card.style.visibility = hidden ? "hidden" : "visible";
      }

      heroText.style.opacity = rise.toFixed(3);
      heroText.style.transform = `translate3d(0, ${((1 - rise) * 40).toFixed(2)}px, 0)`;
      heroText.style.pointerEvents = rise > 0.5 ? "auto" : "none";

      heroCue.style.opacity = (1 - clamp(p * 8)).toFixed(3);
    };

    const updateTopbar = () => {
      const on = window.scrollY > heroTop + heroHeight - stageHeight * 0.6;
      if (on !== topbarState) {
        topbarState = on;
        setTopbarOn(on);
      }
    };

    // Frame-rate independent easing toward the scroll position.
    const loop = (now) => {
      const dt = Math.min(now - last, 50);
      last = now;
      current += (target - current) * (1 - Math.exp(-dt / TAU));
      if (Math.abs(target - current) < 0.0004) {
        current = target;
        running = false;
      } else {
        frame = requestAnimationFrame(loop);
      }
      apply(current);
    };

    const onScroll = () => {
      updateTopbar();
      if (reduceMotion) return;
      target = progress();
      if (!running) {
        running = true;
        last = performance.now();
        frame = requestAnimationFrame(loop);
      }
    };

    const onResize = () => {
      measure();
      onScroll();
    };

    measure();
    updateTopbar();
    if (!reduceMotion) {
      // Start in the right place (e.g. after a refresh halfway down the page)
      target = current = progress();
      apply(current); // also creates the compositor layers before the first scroll
      card.querySelector("img")?.decode?.().catch(() => {});
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    window.addEventListener("load", onResize); // images can change the height

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("load", onResize);
      cancelAnimationFrame(frame);
    };
  }, []);

  /* ------------------------------------------------------------------
     Scroll reveals
     ------------------------------------------------------------------ */
  useEffect(() => {
    const els = rootRef.current?.querySelectorAll(".reveal") ?? [];
    if (!("IntersectionObserver" in window) || prefersReducedMotion()) {
      els.forEach((el) => el.classList.add("is-visible"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add("is-visible");
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: "0px 0px -12% 0px", threshold: 0.12 }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  /* ------------------------------------------------------------------
     Voting handlers
     ------------------------------------------------------------------ */

  // Handle ticket number changes.
  const handleTicketChange = (event) => {
    const value = event.target.value;

    setTicketNumber(value);

    const normalized = normalizeTicket(value);

    const alreadyUsed =
      normalized.length > 0 &&
      (hasTicketVoted(normalized) || sessionUsedTickets.includes(normalized));

    showHint(alreadyUsed ? "This ticket has already been used to vote." : "", alreadyUsed ? "error" : "");
  };

  // Pick a person. Picking another one simply replaces the previous pick:
  // only one participant can be selected (and voted for) at a time.
  const pick = (personId) => {
    if (hasVoted || submitting) return;
    setSelected(personId);
    showHint("");
  };

  // Cast vote.
  const castVote = async () => {
    if (hasVoted || submitting) return;

    // Validate ticket number.
    if (!normalizedTicket) {
      showHint("Please enter your ticket number.", "error");
      return;
    }

    // Ticket numbers are exactly 6 characters: letters and/or digits.
    if (!/^[A-Za-z0-9]{6}$/.test(normalizedTicket)) {
      showHint("Your ticket number must be exactly 6 characters (letters and digits only).", "error");
      return;
    }

    // Validate selected person.
    if (!PEOPLE.some((p) => p.id === selected)) {
      showHint("Pick a participant before you vote.", "error");
      return;
    }

    // Check local storage.
    if (hasTicketVoted(normalizedTicket)) {
      showHint("This ticket has already been used to vote.", "error");
      return;
    }

    const personId = selected;

    setSubmitting(true);
    showHint("");

    try {
      const res = await fetch(API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          personId,
          ticketNumber: normalizedTicket,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        // If the server confirms this ticket was already used,
        // remember that information locally as well.
        if (res.status === 409 && data.error?.toLowerCase().includes("already")) {
          saveUsedTicket(normalizedTicket);

          setSessionUsedTickets((previous) =>
            previous.includes(normalizedTicket) ? previous : [...previous, normalizedTicket]
          );
        }

        throw new Error(
          data.message ||
            data.error ||
            data.detail ||
            "Invalid ticket number or ticket already used."
        );
      }

      // The server successfully registered the vote.
      // Save a local copy for future visits.
      const savedLocally = saveUsedTicket(normalizedTicket);

      // Also remember the ticket in React state.
      setSessionUsedTickets((previous) =>
        previous.includes(normalizedTicket) ? previous : [...previous, normalizedTicket]
      );

      if (savedLocally) {
        showHint("Your vote has been successfully recorded!", "ok");
      } else {
        showHint(
          "Your vote was recorded successfully, but this browser could not save the ticket locally.",
          "ok"
        );
      }
    } catch (error) {
      showHint(
        error.message || "Your vote wasn't saved. Check your connection and try again.",
        "error"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    castVote();
  };

  /* ------------------------------------------------------------------
     Markup
     ------------------------------------------------------------------ */
  return (
    <div ref={rootRef}>
      <div className="grain" aria-hidden="true"></div>

      <header className={`topbar${topbarOn ? " is-on" : ""}`} id="topbar">
        <a className="topbar__mark" href="#top" aria-label="Back to top">
          <span className="script">Balul Bobocilor</span>
          <span className="topbar__title">Walk of Fame</span>
        </a>
        <nav className="topbar__nav" aria-label="Sections">
          <a href="#vote" className="topbar__cta">Vote</a>
        </nav>
      </header>

      <main id="top">
        {/* HERO */}
        <section className="hero" id="hero" ref={heroRef} aria-label="Balul Bobocilor: Walk of Fame">
          <div className="hero__stage">
            <div className="hero__card" ref={heroImgRef}>
              <img
                className="hero__img"
                src={HERO_IMAGE}
                width="1179"
                height="1248"
                alt="Balul Bobocilor: Walk of Fame, directed by LSAC Iași. 6 December, Vivid Lounge."
                fetchPriority="high"
                decoding="async"
              />
            </div>

            <div className="hero__text" ref={heroTextRef}>
              <p className="eyebrow">6 December &middot; Vivid Lounge &middot; Iași</p>
              <h1 className="hero__headline">
                Ten participants.
                <br />
                <em>One star</em> on the Walk.
              </h1>
              <p className="hero__lede">
                This year's freshers' ball, directed by LSAC Iași, turns Vivid Lounge into a boulevard of
                premieres. Ten participants have each stepped into a film role. Scroll down to meet them,
                then cast your vote for the one who deserves the brightest star.
              </p>
              <a className="btn btn--ghost" href="#vote">Meet them &amp; vote</a>
            </div>

            <div className="hero__cue" ref={heroCueRef} aria-hidden="true">
              <span>Scroll</span>
              <i></i>
            </div>
          </div>
        </section>

        {/* PARTICIPANTS + VOTE, one section: the posters are the ballot */}
        <section className="vote" id="vote" aria-labelledby="vote-title">
          <div className="vote__head reveal">
            <p className="eyebrow eyebrow--red">Now showing &middot; Popularity vote</p>
            <h2 id="vote-title" className="section-title">Who earns the star?</h2>
            <p className="section-sub">
              Five films, five couples, one red carpet. Choose your favourite, then enter your ticket
              number below.
            </p>

            {/* The one-vote rule, stated clearly before the posters */}
            <p className="vote__notice" role="note">
              <strong>You can vote for only one participant.</strong>
              Each ticket has a single vote, and it can't be changed once you cast it.
            </p>
          </div>

          <form className="ballot" id="ballot" noValidate onSubmit={handleSubmit}>
            <fieldset className="walk-set" disabled={hasVoted || submitting}>
              <legend className="sr-only">
                Choose your favourite participant. You can vote for only one participant.
              </legend>

              <ol className="couples">
                {COUPLES.map(({ film, members }, ci) => (
                  <li key={film} className="couple reveal">
                    <header className="couple__head">
                      <h3 className="couple__film">{film}</h3>
                    </header>

                    <div className="couple__pair">
                      {members.map((p, mi) => {
                        const n = ci * 2 + mi + 1; // star number 1 to 10
                        const isPicked = selected === p.id;
                        const chooseLabel = isPicked ? (hasVoted ? "Your vote" : "Your pick") : "Choose";

                        return (
                          <article key={p.id} className="member">
                            <figure className="poster">
                              <div className="poster__frame">
                                <img
                                  src={p.image}
                                  width="1125"
                                  height={p.h}
                                  loading="lazy"
                                  decoding="async"
                                  alt={p.alt}
                                />
                              </div>
                              <span className="poster__star" aria-hidden="true">
                                <svg viewBox="0 0 100 96">
                                  <use href="#star" />
                                </svg>
                                <b>{n}</b>
                              </span>
                            </figure>

                            <div className="member__copy">
                              <p className="member__role">as {p.character}</p>
                              <h4 className="member__name">{p.name}</h4>
                              {/* The label's ::after covers the whole card, so a tap anywhere picks this person */}
                              <label className="member__choose" htmlFor={`pick-${p.id}`}>
                                {chooseLabel}
                                <span className="sr-only"> {p.name}</span>
                              </label>
                            </div>

                            {/* The real radio is placed AFTER the copy so it sits at the bottom of the card,
                                next to the "Choose" pill. Focusing it then never scrolls the page up to the photo. */}
                            <input
                              className="member__radio"
                              type="radio"
                              id={`pick-${p.id}`}
                              name="person"
                              value={p.id}
                              checked={isPicked}
                              onChange={() => pick(p.id)}
                            />
                          </article>
                        );
                      })}
                      <span className="couple__amp script" aria-hidden="true">&amp;</span>
                    </div>
                  </li>
                ))}
              </ol>
            </fieldset>

            {/* TICKET + SUBMIT */}
            <div className="ballot__panel">
              <p className="ballot__choice" aria-live="polite">
                Your pick
                <strong className={selectedPerson ? "" : "is-empty"}>
                  {selectedPerson ? selectedPerson.name : "Choose a participant above"}
                </strong>
              </p>

              <div className="ticket-field">
                <label htmlFor="ticketNumber">Enter your ticket number</label>
                <input
                  id="ticketNumber"
                  type="text"
                  inputMode="text"
                  autoCapitalize="characters"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder="e.g. MX4T9H"
                  value={ticketNumber}
                  onChange={handleTicketChange}
                  disabled={submitting}
                  autoComplete="off"
                  maxLength={6}
                  pattern="[A-Za-z0-9]{6}"
                  aria-describedby="ticketNote voteHint"
                />
                <p className="ticket-field__note" id="ticketNote">
                  Your ticket number must be <strong>exactly 6 characters</strong>, letters and/or digits
                  (e.g. MX4T9H).
                </p>
              </div>

              <p className="ballot__rule">
                <strong>Only one participant, only one vote.</strong> Double-check your pick before you
                cast it: it can't be changed afterwards.
              </p>

              <div className="ballot__foot">
                <button
                  type="submit"
                  className={`btn btn--red${submitting ? " is-busy" : ""}`}
                  disabled={hasVoted || submitting}
                >
                  {hasVoted ? "Vote cast" : submitting ? "Counting your vote…" : "Cast my vote"}
                </button>
                <p
                  className={`ballot__status${hintKind ? ` is-${hintKind}` : ""}`}
                  id="voteHint"
                  role="status"
                  aria-live="polite"
                >
                  {hint}
                </p>
              </div>
            </div>
          </form>
        </section>
      </main>

      <footer className="footer">
        <p className="script footer__script">Balul Bobocilor</p>
        <p className="footer__title">Walk of Fame</p>
        <p className="footer__meta">Directed by LSAC Iași &middot; 6 December &middot; Vivid Lounge</p>
      </footer>

      {/* Shared star shape for the poster stars */}
      <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
        <defs>
          <path
            id="star"
            d="M50 3 L61.8 36.2 L97 37.1 L69.1 58.8 L79.4 92.6 L50 72.6 L20.6 92.6 L30.9 58.8 L3 37.1 L38.2 36.2 Z"
          />
        </defs>
      </svg>
    </div>
  );
}