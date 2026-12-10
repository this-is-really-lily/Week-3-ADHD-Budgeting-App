import axe from "axe-core";
import { expect } from "vitest";

/**
 * Runs the axe accessibility checker on what a test drew. The test page can't
 * measure real colors, so color contrast is checked in the browser instead,
 * and "region" is off because components are tested outside a full page.
 */
export async function expectNoAxeViolations(container: Element) {
  const results = await axe.run(container, {
    rules: {
      "color-contrast": { enabled: false },
      region: { enabled: false },
    },
  });
  const problems = results.violations.map(
    (violation) => `${violation.id}: ${violation.help} (${violation.nodes.length} place(s))`,
  );
  expect(problems).toEqual([]);
}
