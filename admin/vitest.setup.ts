// Adds DOM matchers such as toBeInTheDocument() to Vitest's expect.
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// Vitest has no global afterEach by default, so React Testing Library
// can't unmount between tests on its own. Do it here.
afterEach(() => {
  cleanup();
});
