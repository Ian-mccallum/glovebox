---
name: write-tests
description: Write tests for code just written in glovebox, using Arrange-Act-Assert, covering happy paths, edge cases, errors and user flows. Use when the user asks to write or add tests, or right after code is built and needs coverage.
---
<!-- harness-template: write-tests v1. Edit freely; this copy belongs to glovebox. -->

# Write Tests

**Tests are promises.** Review the code written above and test it. A test that cannot fail is not a test.

## This project

| | |
|---|---|
| Product | A voice-first automotive intelligence platform. Give the car you already own a voice. Vehicle intelligence, navigation, entertainment, and diagnostics connected through one conversation. |
| Stack | Astro, CSS, JavaScript, and WebGL |
| Run tests | `make verify` |
| Prove it all | `make verify` |
| Must not | Present simulated telemetry or diagnostics as real or verified. Avoid safety-critical controls, orange accents, static white section backgrounds, text walls, generic AI startup aesthetics, purple gradients, AI orbs, excessive rounded cards, and stock illustrations. |

## Steps

1. **Find what was built:** new or changed functions, components, routes, flows.
2. **Find the existing test style:** open the nearest existing test file and copy its imports, helpers and naming. Don't introduce a second test framework.
3. **Write tests (Arrange, Act, Assert)** next to the existing ones.
4. **Prove each test can fail:** break the code or the expectation once, watch the test fail, then restore it.
5. **Run** `make verify`, then `make verify`. All green, no skips added.

## Required categories

- [ ] **Happy path:** the main flow works
- [ ] **Edge cases:** empty, null, zero, one, many, very long, unicode
- [ ] **Error paths:** bad input and failing dependencies are handled and reported
- [ ] **Regression:** for a bug fix, a test that failed before the fix
- [ ] **Interaction:** clicks, keyboard and focus behave
- [ ] **Accessibility:** roles and labels exist (query by role, not by class)

## Example shape

```ts
it("shows an error when the email is invalid", async () => {
  // Arrange
  render(<SignupForm />);
  // Act
  await userEvent.type(screen.getByRole("textbox", { name: /email/i }), "nope");
  await userEvent.click(screen.getByRole("button", { name: /sign up/i }));
  // Assert
  expect(screen.getByRole("alert")).toHaveTextContent(/valid email/i);
});
```

## Quality rules

- Test behaviour the user or caller sees, not private implementation details.
- One reason to fail per test. The name says what broke.
- No sleeps; wait for conditions. No network; fake it at the boundary.
- Mock only what you don't own. Over-mocked tests pass while production breaks.
- Don't test the framework or third-party libraries.

## Output

List each test added (file and name), what it proves, and the output of `make verify`.
