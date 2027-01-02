# Testing

## Scope and Terms

These rules apply to all automated tests.

| Term               | Meaning                                                                                                                |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| Sociable unit test | A unit test that uses real implementations of collaborators. It uses in-memory substitutes for external systems.       |
| Solitary unit test | A unit test that replaces all collaborators with mocks.                                                                |
| Module test        | A test of a complete use case through an incoming adapter. It includes real business logic and real outgoing adapters. |

## Unit Tests

### Required Properties

- A unit test should be fast.
- A unit test should be independent. It shouldn't depend on other tests or on test order.
- A unit test should be repeatable. It should give the same result in each environment.

### Preferred Style: Sociable

- Unit tests should be sociable. A solitary unit test is acceptable only when a sociable test is not practical.
- A sociable unit test should call the public API of the unit. It shouldn't call internal classes directly. In `web`, `cli` and the `adapters` and `web` parts of a module, what counts as the public API is a matter of judgment.
- The unit should be tested as a group of classes. There shouldn't be one test class for each production class.
- Collaborators that are inside the unit should be real implementations.
- An external system that the test needs as state (for example, a repository) should be replaced by a simple in-memory substitute. The substitute should be updated when the real adapter changes.
- A test shouldn't fail after a refactoring that keeps the observable behavior. If it does, the test is coupled to the implementation and should be changed.
- A mixed style (real implementations for some collaborators, mocks for others) is preferred to a test that mocks all collaborators.

### When to Use a Mock

A collaborator should be a real implementation when:

- it belongs only to the class under test (example: a strategy used by only one client),
- it is an aggregate or other domain object,
- a mock would copy its logic (example: a mapper),
- it is a utility class.

A collaborator should be a mock or an in-memory substitute when:

- it is shared by many classes and is not part of the unit,
- it does side effects: database, HTTP call, or message broker. A repository should be an in-memory substitute. A "fire and forget" message should be a simple mock.

A mapper that needs mocks for its own dependencies is a design problem. Mappers should be kept simple.

### One Test, One Behavior

- A test should verify exactly one behavior.
- A test shouldn't combine two independent behaviors. Behaviors are independent when they can change for different reasons. Example: "create user" and "send welcome email".
- The test name should state the behavior. Example: `shouldReserveRoom`.
- The test should have three separate, clear parts: given, when, then.

### Test Location

- A test file is named after the behavior it covers.
- In `web`, `cli` and `server`, tests import the production code of their own package from `src`.
- In `server`, tests import only the public entry point, `src/index.ts`.
- A module keeps the tests of its parts in `test/domain`, `test/adapters` and `test/http`. Inside them, a test sits in the folder that matches its source folder.
- The `web` part of a module is tested together with the frame that mounts it, in the tests of `web`. Those tests import it from its entry point.

### What Not to Unit Test

- Adapters for external systems shouldn't be unit tested. Integration tests cover them. There are two exceptions:
  - When an external system can't run in a container, as with GitHub, its adapter may be tested against a fake of the interface it calls the system through. These tests check the interaction with the system, not business logic.
  - A pure function inside such an adapter that interprets the system's output may be unit tested.
- A test replaces that interface. It shouldn't fake the command behind it, such as `gh`. A test of the real client may remove the command, to check that a missing one is recognised.
- Configuration classes without logic shouldn't be unit tested.
- Simple getters and setters without logic shouldn't be tested.

## Integration Tests

- Integration tests should verify the interaction with an external system. They shouldn't verify business logic.
- Each adapter with non-trivial logic should have its own integration test.
- The test should use the same type of external system as production. A container with a real database is preferred to an in-memory database.
- Database adapter tests should verify custom queries, entity mappings, and schema migrations.
- Tests shouldn't leave data that changes other tests. They should use a rollback or an explicit cleanup.
- Message broker adapter tests should verify the content of the sent message, including the topic and the format of the payload.
- A test of a simple message-sending adapter may be omitted when a module test covers it.
- Incoming web adapter tests should verify URL mapping, request parsing, response status, headers, and body, input validation, error responses, and authorization.
- An incoming adapter test should replace the use case with a mock. It shouldn't test business logic.
- Tests shouldn't verify the internal behavior of the framework.

## Module Tests

- A module test should verify a complete use case from the client point of view: from the incoming request to the response and all side effects.
- Module tests should exist only for critical business use cases, main happy paths, and complex integrations between components.
- Module tests shouldn't cover edge cases. Unit tests should cover them.
- Module tests shouldn't be the only test type. They are slower than unit tests, couple the tests to the adapters, and make edge cases hard to test.
- A module test should verify all results of the use case:
  - the response (status, headers, body)
  - the persisted state
  - the published messages
  - other side effects (for example, files or calls to external APIs)
- The test should use the same type of database and message broker as production, or a close substitute.
- Test data (for example, the database state) should be prepared explicitly in each test or test class, not inherited from other tests.
- Code that sends requests and checks results should be in small helper methods, so the test stays readable.
- Dashboard API tests, which check what a real metric group returns, live in `packages/cli/test/module`. A test that requests a quick group result over HTTP uses `dashboardGroupResult` from `packages/cli/test/module/dashboard-group-result.ts`. A test in `packages/server/test` replaces the use case, so it is not a dashboard API test.

## Browser Tests

- A browser test should be either a module test (critical use case, main happy path, complex integration) or a check of what only a real browser can check: layout, focus order and focus movement, mouse geometry and gestures, CSS behaviour.
- Browser tests shouldn't cover edge cases. `web` tests should cover them.
- A click, a key press or a change of what the page shows doesn't need a browser. A `web` test in `packages/web/test/dom` should mount the whole app over the fake sources and act and read as a user does.

## Practices to Avoid

### Duplicated Test Doubles

- A test double for a port should be defined once and shared by the tests. A test shouldn't build its own copy of the whole interface.
- Fix: add a shared builder with defaults that a test can leave alone, and override in each test only the members that the test uses.
- In `cli` tests and `e2e`, build `Adapters` with `adaptersOver` from `packages/cli/test/adapters-over.ts`, and pass only the adapters the test cares about.

### Interaction Verification

- A test shouldn't verify calls on mocks or fakes, unless the call is the observable result (for example, a "fire and forget" message). This also applies to a lint suppression for a mock call matcher.
- A test shouldn't verify a call when a result assertion already fails if the call does not occur.
- Fix: verify the observable result: a returned value or a changed state.

### Parameterized Tests

- A parameterized test shouldn't be used when each parameter needs a different assertion.
- Fix: write one test for each case.

### Lenient and Unused Mocks

- A test shouldn't use lenient mocks.
- A test shouldn't contain a mock, stub, or field that it does not use.
- A test shouldn't have a "no other interactions" check added by default.
- Fix: remove the unused mock, stub, or field. In frameworks where mocks are lenient by default, check that each stub is necessary.

# Documentation

- Docs in `docs/details/` describe concepts and behaviour. For the dashboard, say that a feature exists and what it covers, not which controls to use.
