import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";

import Home from "./page";

test("shows the portal name as the main heading", () => {
  render(<Home />);

  expect(
    screen.getByRole("heading", { level: 1, name: "Pocket Bank Admin" }),
  ).toBeInTheDocument();
});
