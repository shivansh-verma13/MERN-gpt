import type { StartInput } from "../types";

export const NEED_RESUME =
  "Your code is used to check what your résumé says, so add your résumé too.";
const REPO = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+(\/tree\/[^?#]+)?\/?$/i;
export type Problem = { box: "repo" | ""; id: string; text: string };

// Trims what was typed and says what, if anything, stops a start.
export function checkStart(typed: StartInput) {
  const input = {
    ...typed,
    role: typed.role.trim(),
    job: typed.job.trim(),
    resume: typed.resume.trim(),
    repo: typed.repo.trim(),
  };
  let problem: Problem | null = null;
  if (input.role.length < 3)
    problem = {
      box: "",
      id: "start-role",
      text: "Say what you're preparing for, in at least 3 letters.",
    };
  else if (input.repo && !input.resume)
    problem = { box: "repo", id: "start-repo", text: NEED_RESUME };
  else if (input.repo && !REPO.test(input.repo))
    problem = {
      box: "repo",
      id: "start-repo",
      text: "Use a public repo address, like https://github.com/you/project.",
    };
  return { input, problem };
}
