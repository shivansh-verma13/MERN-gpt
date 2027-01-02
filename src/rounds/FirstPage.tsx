import { useEffect, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import type { SessionFormat, StartInput } from "../types";
import Robot from "./Robot";
import { checkStart, NEED_RESUME } from "./check";
import type { Problem } from "./check";

export const emptyStart: StartInput = {
  role: "",
  job: "",
  resume: "",
  repo: "",
  format: "text",
};
const WAYS: [SessionFormat, string, string, string][] = [
  ["text", "Typing", "typing", "Write your answers."],
  ["audio", "Speaking", "speaking", "Say your answers aloud."],
  ["video", "Video", "video", "Speak with your camera preview on."],
  [
    "simulation",
    "Full screen",
    "speaking, in full screen",
    "Camera and microphone needed.",
  ],
];

type Box = "resume" | "repo" | "job";
const Icon = ({ children }: { children: ReactNode }) => (
  <svg
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
);
const BOXES: { key: Box; id: string; name: string; icon: ReactNode }[] = [
  {
    key: "resume",
    id: "start-cv",
    name: "Résumé",
    icon: (
      <Icon>
        <path d="M6 3h8l4 4v14H6z" />
        <circle cx="12" cy="11" r="1.8" />
        <path d="M9 17c.4-1.8 1.5-2.6 3-2.6s2.6.8 3 2.6" />
      </Icon>
    ),
  },
  {
    key: "repo",
    id: "start-repo",
    name: "Code",
    icon: (
      <Icon>
        <path d="M8 7l-5 5 5 5M16 7l5 5-5 5" />
      </Icon>
    ),
  },
  {
    key: "job",
    id: "start-job",
    name: "Job post",
    icon: (
      <Icon>
        <rect x="3" y="8" width="18" height="12" rx="2" />
        <path d="M9 8V5h6v3M3 13h18" />
      </Icon>
    ),
  },
];

export default function FirstPage({
  onStart,
  onSample,
  initial = emptyStart,
  onChange,
  signedIn = false,
  onAccount,
  status,
  problem: found,
  focusHeading = false,
}: {
  onStart: (input: StartInput) => void;
  onSample: () => void;
  // What was typed before the person left this page.
  initial?: StartInput;
  onChange?: (input: StartInput) => void;
  signedIn?: boolean;
  onAccount?: () => void;
  // What the app has to say about the last press.
  status?: { text: string; failed?: boolean };
  // What stopped a start that had to wait for the server.
  problem?: Problem | null;
  // The person came here from another page of the app.
  focusHeading?: boolean;
}) {
  const [input, setInput] = useState(initial);
  const [open, setOpen] = useState<Box | "">("");
  const [ways, setWays] = useState(false);
  const [error, setError] = useState<{ id: string; text: string } | null>(null);
  const [focus, setFocus] = useState<{ id: string } | null>(null);
  useEffect(() => {
    if (focus) document.getElementById(focus.id)?.focus();
  }, [focus]);
  const heading = useRef<HTMLHeadingElement>(null);
  const arrived = useRef(focusHeading);
  useEffect(() => {
    if (arrived.current) heading.current?.focus();
  }, []);

  function change(key: keyof StartInput, value: string) {
    const next = { ...input, [key]: value };
    setInput(next);
    setError(null);
    onChange?.(next);
  }
  function fail({ box, id, text }: Problem) {
    if (box) setOpen(box);
    setError({ id, text });
    setFocus({ id });
  }
  useEffect(() => {
    if (found) fail(found);
  }, [found]);
  function start(event: FormEvent) {
    event.preventDefault();
    const checked = checkStart(input);
    if (checked.problem) return fail(checked.problem);
    setError(null);
    onStart(checked.input);
  }
  const wrong = (id: string) =>
    error?.id === id
      ? { "aria-invalid": true, "aria-describedby": id + "-error" }
      : {};
  const problem = (id: string) =>
    error?.id === id && (
      <p key="error" className="lab-error" id={id + "-error"} role="alert">
        {error.text}
      </p>
    );
  const needsResume = !input.resume.trim();
  const way = WAYS.find(([value]) => value === input.format) ?? WAYS[0];

  return (
    <div className="lab">
      <header className="lab-nav">
        <span className="lab-name">Interview Lab</span>
        <a
          href={signedIn ? "#practice" : "#signin"}
          onClick={(event) => {
            event.preventDefault();
            onAccount?.();
          }}
        >
          {signedIn ? "Your practice" : "Sign in"}
        </a>
      </header>
      <main className="lab-main">
        <h1 ref={heading} tabIndex={-1}>
          Practise the interview before the real one.
        </h1>
        <form className="lab-form" onSubmit={start} noValidate>
          <label className="lab-question" htmlFor="start-role">
            What are you preparing for?
          </label>
          <div className="lab-row">
            <input
              id="start-role"
              className="lab-field"
              placeholder="Backend developer"
              maxLength={100}
              value={input.role}
              onChange={(e) => change("role", e.target.value)}
              {...wrong("start-role")}
            />
            <button className="lab-start">Start</button>
          </div>
          {problem("start-role")}
          <p className="lab-status" role="status">
            {!status?.failed && status?.text}
          </p>
          {status?.failed && (
            <p className="lab-error" role="alert">
              {status.text}
            </p>
          )}
        </form>
        <div className="lab-work">
          <p>Add your own work, and I&apos;ll ask about that too.</p>
          <div className="lab-adds">
            {BOXES.map(({ key, id, name, icon }) => (
              <button
                key={key}
                type="button"
                className={"lab-raised lab-add lab-add-" + key}
                aria-label={name}
                aria-expanded={open === key}
                aria-controls={id + "-box"}
                aria-describedby={input[key].trim() ? id + "-added" : undefined}
                onClick={() => setOpen(open === key ? "" : key)}
              >
                <span className="lab-icon">{icon}</span>
                <span>
                  {name}
                  {input[key].trim() && (
                    <small id={id + "-added"} aria-hidden="true">
                      Added
                    </small>
                  )}
                </span>
              </button>
            ))}
          </div>
          <div id="start-cv-box" className="lab-box" hidden={open !== "resume"}>
            <label htmlFor="start-cv">Your résumé</label>
            <textarea
              id="start-cv"
              className="lab-field"
              rows={3}
              maxLength={10000}
              placeholder="Paste the text here"
              value={input.resume}
              onChange={(e) => change("resume", e.target.value)}
            />
            <p>Leave out names you don&apos;t want to share.</p>
          </div>
          <div id="start-repo-box" className="lab-box" hidden={open !== "repo"}>
            {needsResume && (
              <div className="lab-need">
                {error?.text === NEED_RESUME ? (
                  problem("start-repo")
                ) : (
                  <p key="note">{NEED_RESUME}</p>
                )}
                <button
                  type="button"
                  className="lab-link"
                  onClick={() => {
                    setOpen("resume");
                    setError(null);
                    setFocus({ id: "start-cv" });
                  }}
                >
                  Add your résumé
                </button>
              </div>
            )}
            <label htmlFor="start-repo">Public GitHub repo</label>
            <input
              id="start-repo"
              type="url"
              className="lab-field"
              maxLength={2000}
              placeholder="https://github.com/you/project"
              value={input.repo}
              onChange={(e) => change("repo", e.target.value)}
              {...wrong("start-repo")}
            />
            {error?.text !== NEED_RESUME && problem("start-repo")}
            <p>I check what your résumé says against your code.</p>
          </div>
          <div id="start-job-box" className="lab-box" hidden={open !== "job"}>
            <label htmlFor="start-job">Job description</label>
            <textarea
              id="start-job"
              className="lab-field"
              rows={3}
              maxLength={8000}
              placeholder="Paste the job post here"
              value={input.job}
              onChange={(e) => change("job", e.target.value)}
            />
            <p>I ask what this job is likely to ask.</p>
          </div>
        </div>
        <button
          type="button"
          className="lab-raised lab-sample"
          onClick={onSample}
        >
          <span className="lab-icon">
            <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
              <path
                fill="currentColor"
                d="M7 4.2v13.6a1 1 0 0 0 1.5.86l11-6.8a1 1 0 0 0 0-1.72l-11-6.8A1 1 0 0 0 7 4.2z"
              />
            </svg>
          </span>
          <span>
            <strong>Try a sample</strong>
            <span>See how it works, no account needed</span>
          </span>
        </button>
        <div className="lab-ways">
          <p>
            You&apos;ll answer by {way[2]}.{" "}
            <button
              type="button"
              className="lab-link"
              aria-expanded={ways}
              onClick={() => setWays(!ways)}
            >
              Other ways to answer
            </button>
          </p>
          {ways && (
            <fieldset>
              <legend>How will you answer?</legend>
              {WAYS.map(([value, name, , note]) => (
                <label key={value}>
                  <input
                    type="radio"
                    name="way"
                    checked={input.format === value}
                    onChange={() => change("format", value)}
                  />
                  <span>
                    <strong>{name}</strong> {note}
                  </span>
                </label>
              ))}
            </fieldset>
          )}
        </div>
      </main>
      <Robot scene="reading" />
    </div>
  );
}
